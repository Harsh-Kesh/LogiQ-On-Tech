import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { loadPersistentProducts } from '@/lib/products';
import { loadCategories } from '@/lib/categories';
import { loadUOMs } from '@/lib/uom';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError, moneyError, priceError } from '@/lib/validation';

const SKU_RE = /^[A-Z0-9][A-Z0-9._\/-]{1,49}$/i;
const BARCODE_RE = /^\d{8,14}$/;
const MAX_ROWS = 1000;

// Returns an error for one CSV row, or null. Blank cells fall back to the old defaults.
function rowError(row: any): string | null {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return 'Row is not a valid record.';
  const name = cleanText(row.itemName || row.name || row.item_name);
  const nameErr = textError(name, 'itemName', { min: 2, max: 200 });
  if (nameErr) return nameErr;
  const sku = cleanText(row.sku);
  if (sku && !SKU_RE.test(sku)) return 'sku must be 2-50 letters, numbers, dot, dash, slash or underscore.';
  const barcode = cleanText(row.barcode);
  if (barcode && !BARCODE_RE.test(barcode)) return 'barcode must be 8-14 digits.';
  const cost = cleanText(row.costPrice);
  const selling = cleanText(row.sellingPrice);
  if (cost) { const e = priceError(cost, 'costPrice'); if (e) return e; }
  if (selling) { const e = priceError(selling, 'sellingPrice'); if (e) return e; }
  if (Number(selling || 0) < Number(cost || 0)) return 'sellingPrice cannot be lower than costPrice.';
  const status = cleanText(row.status).toUpperCase();
  if (status && !['ACTIVE', 'DRAFT', 'DISCONTINUED'].includes(status)) return 'status must be ACTIVE, DRAFT or DISCONTINUED.';
  const descErr = textError(String(row.description ?? '').trim(), 'description', { required: false, max: 2000 });
  if (descErr) return descErr;
  for (const k of ['category', 'uom', 'uomCode']) {
    const e = textError(cleanText(row[k]), k, { required: false, max: 100 });
    if (e) return e;
  }
  return null;
}

const isBlankRow = (row: any) =>
  row && typeof row === 'object' && !Array.isArray(row) && Object.values(row).every((v) => !String(v ?? '').trim());

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (user?.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Only the Platform Owner can import items.' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => null);
    const rawItems = body?.items;

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return NextResponse.json({ error: 'CSV items payload array is required.' }, { status: 400 });
    }
    if (rawItems.length > MAX_ROWS) {
      return NextResponse.json({ error: `A single import is capped at ${MAX_ROWS} rows. Split the file and import in batches.` }, { status: 400 });
    }

    // Validate every row before writing anything, so a bad row never leaves a half-imported file.
    for (let idx = 0; idx < rawItems.length; idx++) {
      if (isBlankRow(rawItems[idx])) continue;
      const err = rowError(rawItems[idx]);
      if (err) return NextResponse.json({ error: `Row ${idx + 1}: ${err}` }, { status: 400 });
    }

    const categories = await loadCategories();
    const uoms = await loadUOMs();
    const persistentProducts = await loadPersistentProducts();
    const existingSkus = new Set(Object.values(persistentProducts).map((p) => p.sku.toUpperCase()));

    const rows: Prisma.ItemMasterCreateManyInput[] = [];
    const rowOfBarcode = new Map<string, number>();

    for (let idx = 0; idx < rawItems.length; idx++) {
      const row = rawItems[idx];
      if (isBlankRow(row)) continue;
      const name = cleanText(row.itemName || row.name || row.item_name);
      const category = cleanText(row.category);
      const uom = cleanText(row.uom || row.uomCode);

      const catObj = categories.find((c) => c.name.toLowerCase() === category.toLowerCase() || c.slug === category);
      const catCode = catObj ? catObj.slug.split('-')[0].toUpperCase() : 'GEN';
      const uomObj = uoms.find((u) => u.code.toLowerCase() === uom.toLowerCase() || u.name.toLowerCase() === uom.toLowerCase());

      const seq = Math.floor(100 + Math.random() * 900);
      let sku = cleanText(row.sku) ? cleanText(row.sku).toUpperCase() : `LQ-${catCode}-${seq}${idx}`;
      if (existingSkus.has(sku)) sku = `${sku}-${Date.now().toString().slice(-4)}`;
      existingSkus.add(sku);

      const barcode = cleanText(row.barcode) || `93123450${Math.floor(10000 + Math.random() * 89999)}`;
      const costPrice = Number(cleanText(row.costPrice) || '0');
      const sellingPrice = Number(cleanText(row.sellingPrice) || '0');
      const status = (cleanText(row.status).toUpperCase() || 'ACTIVE') as 'ACTIVE' | 'DRAFT' | 'DISCONTINUED';

      if (rowOfBarcode.has(barcode)) {
        return NextResponse.json({ error: `Row ${idx + 1}: barcode ${barcode} repeats row ${rowOfBarcode.get(barcode)! + 1}.` }, { status: 400 });
      }
      rowOfBarcode.set(barcode, idx);

      rows.push({
        id: `item_csv_${Date.now()}_${idx}`,
        sku,
        barcode,
        itemName: name,
        description: String(row.description ?? '').trim() || null,
        costPrice,
        sellingPrice,
        moq: 1,
        status,
        vendorId: null,
        categoryId: catObj ? catObj.id : null,
        uomId: uomObj ? uomObj.id : null,
      });
    }

    const clash = await prisma.itemMaster.findFirst({
      where: { barcode: { in: [...rowOfBarcode.keys()] } },
      select: { barcode: true, itemName: true },
    });
    if (clash) {
      return NextResponse.json(
        { error: `Row ${rowOfBarcode.get(clash.barcode)! + 1}: barcode ${clash.barcode} is already used by "${clash.itemName}". Nothing was imported.` },
        { status: 409 }
      );
    }

    // One statement: the whole file imports, or none of it does.
    const { count: createdCount } = await prisma.itemMaster.createMany({ data: rows });

    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: 'CSV_BULK_ITEMS_IMPORTED',
      module: 'MASTER_DATA_MDM',
      payloadJson: { count: createdCount },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: `Imported ${createdCount} items.`,
      importedCount: createdCount,
    });
  } catch (error: any) {
    return NextResponse.json({ error: 'Failed to process CSV bulk import.' }, { status: 500 });
  }
}
