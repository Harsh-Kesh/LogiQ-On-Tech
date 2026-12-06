import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadPersistentProducts, PersistentProduct, calculateMarginAndMarkup, validateStorePublish, createItemMasterRecord, updateItemMasterRecord, deleteItemMasterRecord } from '@/lib/products';
import { loadCategories } from '@/lib/categories';
import { loadUOMs } from '@/lib/uom';
import { upsertVendorMasterRecord } from '@/lib/vendor-master';
import { prisma } from '@/lib/prisma';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError, emailError, intError, moneyError, priceError } from '@/lib/validation';

const ITEM_STATUSES = ['ACTIVE', 'DRAFT', 'DISCONTINUED'];
const WARRANTY_START_RULES = ['DELIVERY_DATE', 'INVOICE_DATE', 'INSTALLATION_DATE'];
const SKU_RE = /^[A-Z0-9][A-Z0-9._\/-]{1,49}$/i;
const BARCODE_RE = /^\d{8,14}$/; // EAN-8 / UPC-A / EAN-13 / GTIN-14
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9 ._\/-]*$/;
const MAX_STORE_IMAGE_CHARS = 5_000_000; // ~3 MB image as a base64 data URL

const has = (v: unknown) => v !== undefined && v !== null && v !== '';

// Validates every field the Item Master form can send. On create the core fields are
// required; on update only the fields actually present in the body are checked.
// `barcodeChanged` lets an edit keep a legacy barcode that predates the GS1 rule.
function itemBodyError(body: any, creating: boolean, barcodeChanged = true): string | null {
  if (creating || body.itemName !== undefined) {
    const e = textError(cleanText(body.itemName), 'Item Name', { min: 2, max: 200 });
    if (e) return e;
  }
  if (creating && has(body.sku)) {
    if (!SKU_RE.test(cleanText(body.sku))) return 'SKU must be 2-50 characters: letters, numbers, dot, dash, slash or underscore.';
  }
  if (has(body.barcode) && barcodeChanged) {
    if (!BARCODE_RE.test(cleanText(body.barcode))) return 'Barcode must be 8-14 digits (e.g. a 13-digit EAN).';
  }
  if (creating || body.costPrice !== undefined) {
    const e = priceError(body.costPrice, 'Cost Price');
    if (e) return e;
  }
  if (creating || body.sellingPrice !== undefined) {
    const e = priceError(body.sellingPrice, 'Selling Price');
    if (e) return e;
  }
  if (has(body.moq)) {
    const e = intError(body.moq, 'Minimum Order Quantity', 1, 1_000_000);
    if (e) return e;
  }
  if (has(body.status) && !ITEM_STATUSES.includes(body.status)) return 'Status must be ACTIVE, DRAFT or DISCONTINUED.';
  for (const [k, label, max] of [['description', 'Description', 2000], ['storeDescription', 'Store Description', 5000]] as const) {
    if (body[k] !== undefined && body[k] !== null) {
      if (typeof body[k] !== 'string') return `${label} must be text.`;
      const e = textError(body[k].trim(), label, { required: false, max });
      if (e) return e;
    }
  }
  for (const [k, label] of [['manufacturerCode', 'Manufacturer Item Code'], ['supplierItemCode', 'Supplier Item Code']] as const) {
    if (has(body[k])) {
      const v = cleanText(body[k]);
      const e = textError(v, label, { required: false, max: 64 });
      if (e) return e;
      if (!CODE_RE.test(v)) return `${label} can only contain letters, numbers, spaces, dot, dash, slash or underscore.`;
    }
  }
  if (has(body.supplierEmail)) {
    const e = emailError(cleanText(body.supplierEmail), { required: false });
    if (e) return `Supplier Email: ${e}`;
  }
  if (has(body.leadTimeDays)) {
    const e = intError(body.leadTimeDays, 'Lead Time (days)', 0, 365);
    if (e) return e;
  }
  if (has(body.mrq)) {
    const e = intError(body.mrq, 'Minimum Reorder Quantity', 0, 1_000_000);
    if (e) return e;
  }
  if (has(body.warrantyPeriodMonths)) {
    const e = intError(body.warrantyPeriodMonths, 'Warranty Period (months)', 0, 120);
    if (e) return e;
  }
  if (has(body.warrantyStartRule) && !WARRANTY_START_RULES.includes(body.warrantyStartRule)) return 'Invalid Warranty Start Rule.';
  if (has(body.taxPercent)) {
    const e = moneyError(body.taxPercent, 'Tax %', 0, 100);
    if (e) return e;
  }
  for (const k of ['serialTracked', 'batchTracked', 'publishToStore']) {
    if (body[k] !== undefined && typeof body[k] !== 'boolean') return `${k} must be true or false.`;
  }
  if (body.imageUrl !== undefined && body.imageUrl !== null && (typeof body.imageUrl !== 'string' || body.imageUrl.length > MAX_STORE_IMAGE_CHARS)) {
    return 'Invalid image.';
  }
  if (body.storeImages !== undefined) {
    if (!Array.isArray(body.storeImages) || body.storeImages.length > 4) return 'A maximum of 4 store images is supported per item.';
    for (const img of body.storeImages) {
      if (typeof img !== 'string' || !/^(data:image\/(png|jpe?g|webp);base64,|https?:\/\/|\/[^\/])/i.test(img) || img.length > MAX_STORE_IMAGE_CHARS) {
        return 'Store images must be PNG, JPG or WEBP files under 3 MB.';
      }
    }
  }
  if (body.attributes !== undefined && body.attributes !== null) {
    if (typeof body.attributes !== 'object' || Array.isArray(body.attributes)) return 'Attributes must be key/value pairs.';
    const entries = Object.entries(body.attributes);
    if (entries.length > 50) return 'A maximum of 50 specification pairs is supported.';
    for (const [key, value] of entries) {
      const ke = textError(cleanText(key), 'Spec name', { max: 60 });
      if (ke) return ke;
      if (typeof value !== 'string') return `Spec '${key}' must have a text value.`;
      const ve = textError(cleanText(value), `Spec '${key}' value`, { max: 200 });
      if (ve) return ve;
    }
  }
  if (body.additionalVendors !== undefined) {
    if (!Array.isArray(body.additionalVendors) || body.additionalVendors.length > 20) return 'Additional vendors must be a list of up to 20 vendors.';
    for (const v of body.additionalVendors) {
      const ne = textError(cleanText(v?.vendorName), 'Additional vendor name', { max: 200 });
      if (ne) return ne;
      const ce = priceError(v?.costPrice, `Cost Price for ${cleanText(v?.vendorName)}`);
      if (ce) return ce;
    }
  }
  for (const k of ['categoryId', 'uomId', 'vendorId']) {
    if (has(body[k]) && (typeof body[k] !== 'string' || body[k].length > 100)) return `Invalid ${k}.`;
  }
  if (has(body.primaryVendorName)) {
    const e = textError(cleanText(body.primaryVendorName), 'Primary Vendor', { max: 200 });
    if (e) return e;
  }
  return null;
}

async function resolveVendorIdByCompanyName(companyName: string): Promise<string | null> {
  const vendor = await prisma.vendor.findFirst({ where: { companyName } });
  return vendor?.id || null;
}

/**
 * Every vendor allocated to an item (the primary one and any additional vendors sourcing
 * it at their own cost) gets, or updates, a Vendor Master sourcing record: that table is
 * the source of truth for "vendor X supplies item Y at cost Z" wherever pricing is looked up.
 */
async function syncVendorSourcing(opts: {
  sku: string;
  itemName: string;
  moq: number;
  primary?: { vendorName: string; cost: number };
  additionalVendors?: unknown;
}) {
  const rows: Array<{ vendorName: string; costOfGoods: number }> = [];
  if (opts.primary?.vendorName) rows.push({ vendorName: opts.primary.vendorName, costOfGoods: opts.primary.cost });
  if (Array.isArray(opts.additionalVendors)) {
    for (const v of opts.additionalVendors as any[]) {
      const vName = v?.vendorName ? String(v.vendorName).trim() : '';
      const vCost = Number(v?.costPrice);
      if (vName && !Number.isNaN(vCost) && vCost >= 0) rows.push({ vendorName: vName, costOfGoods: vCost });
    }
  }
  for (const row of rows) {
    await upsertVendorMasterRecord({
      vendorName: row.vendorName,
      itemCode: opts.sku,
      itemDescription: opts.itemName,
      costOfGoods: row.costOfGoods,
      currency: 'AUD',
      moq: opts.moq,
      leadTimeDays: 7,
      paymentTerms: 'Net 30',
      incoterms: 'EXW',
    }).catch((e) => console.error('Vendor sourcing upsert failed:', e?.message));
  }
}

async function resolveVendorById(vendorId?: string, vendorEmail?: string): Promise<{ id: string; companyName: string } | null> {
  if (!vendorId && !vendorEmail) return null;
  const vendor = await prisma.vendor.findFirst({
    where: {
      OR: [
        ...(vendorId ? [{ id: vendorId }] : []),
        ...(vendorEmail ? [{ user: { email: vendorEmail } }] : []),
      ],
    },
  });
  return vendor ? { id: vendor.id, companyName: vendor.companyName } : null;
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const search = (searchParams.get('search') || '').toLowerCase().trim();
  const categoryId = searchParams.get('categoryId');
  const uomId = searchParams.get('uomId');
  const status = searchParams.get('status');
  const minPrice = searchParams.get('minPrice');
  const maxPrice = searchParams.get('maxPrice');
  const attrKey = searchParams.get('attrKey');
  const attrValue = (searchParams.get('attrValue') || '').toLowerCase().trim();

  const persistentProducts = await loadPersistentProducts();
  let items = Object.values(persistentProducts);

  if (search) {
    items = items.filter(
      (i) =>
        i.itemName.toLowerCase().includes(search) ||
        i.sku.toLowerCase().includes(search) ||
        i.barcode.toLowerCase().includes(search) ||
        (i.description && i.description.toLowerCase().includes(search))
    );
  }

  if (categoryId) {
    items = items.filter((i) => i.categoryId === categoryId);
  }

  if (uomId) {
    items = items.filter((i) => i.uomId === uomId || i.uomCode === uomId);
  }

  if (status) {
    items = items.filter((i) => i.status === status);
  }

  if (minPrice) {
    const minP = parseFloat(minPrice);
    if (!isNaN(minP)) items = items.filter((i) => i.sellingPrice >= minP);
  }

  if (maxPrice) {
    const maxP = parseFloat(maxPrice);
    if (!isNaN(maxP)) items = items.filter((i) => i.sellingPrice <= maxP);
  }

  if (attrKey && attrValue) {
    items = items.filter((i) => {
      if (!i.attributes) return false;
      const val = i.attributes[attrKey];
      return val && val.toLowerCase().includes(attrValue);
    });
  }

  return NextResponse.json({ items, total: items.length });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (user?.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Only the Platform Owner can add items.' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }
    const fieldError = itemBodyError(body, true);
    if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });
    const {
      itemName,
      sku: requestedSku,
      barcode,
      costPrice,
      sellingPrice,
      moq,
      status,
      description,
      categoryId,
      uomId,
      attributes,
      imageUrl,
      vendorId: bodyVendorId,
      primaryVendorName,
      additionalVendors,
      publishToStore,
      storeDescription,
      storeImages,
      manufacturerCode,
      supplierItemCode,
      supplierEmail,
      leadTimeDays,
      mrq,
      serialTracked,
      batchTracked,
      warrantyPeriodMonths,
      warrantyStartRule,
      taxPercent,
    } = body;

    // Every item must be supplied by a registered vendor — there is no such thing as
    // "LogiQ-On internal stock" here, since all warehouse stock is vendor-owned consigned
    // inventory (see the procurement model this app follows).
    if (!bodyVendorId && (!primaryVendorName || !String(primaryVendorName).trim())) {
      return NextResponse.json({ error: 'Data Governance Lock: A Primary Vendor is required for every item.' }, { status: 400 });
    }

    const cost = parseFloat(costPrice || '0');
    const selling = parseFloat(sellingPrice || '0');
    const parsedMoq = moq !== undefined && moq !== '' ? parseInt(moq, 10) : 1;

    // Price Sanity Governance Validation
    if (isNaN(cost) || cost < 0 || isNaN(selling) || selling < 0) {
      return NextResponse.json({ error: 'Data Governance Lock: Prices must be non-negative numbers.' }, { status: 400 });
    }
    if (selling < cost) {
      return NextResponse.json(
        { error: `Data Governance Lock: Selling price ($${selling.toFixed(2)}) cannot be lower than cost price ($${cost.toFixed(2)}).` },
        { status: 400 }
      );
    }
    if (isNaN(parsedMoq) || parsedMoq < 1) {
      return NextResponse.json({ error: 'Data Governance Lock: Minimum Order Quantity (MOQ) must be an integer >= 1.' }, { status: 400 });
    }

    // Category Lookup
    const categories = await loadCategories();
    const catObj = categories.find((c) => c.id === categoryId || c.slug === categoryId);
    const catCode = catObj ? catObj.slug.split('-')[0].toUpperCase() : 'GEN';

    // UOM Lookup
    const uoms = await loadUOMs();
    const uomObj = uoms.find((u) => u.id === uomId || u.code === uomId);
    if (has(categoryId) && !catObj) return NextResponse.json({ error: 'Selected category not found.' }, { status: 400 });
    if (has(uomId) && !uomObj) return NextResponse.json({ error: 'Selected unit of measure not found.' }, { status: 400 });

    // Global Duplicate Governance Validation Checks
    const persistentProducts = await loadPersistentProducts();
    const existingItems = Object.values(persistentProducts);

    // SKU defaults to system-generated, but the owner can supply their own code instead
    // (e.g. to match an existing paper catalogue or barcode scheme) — it just has to be unique.
    const existingSkus = new Set(existingItems.map((i) => i.sku.toUpperCase()));
    let finalSku = '';
    const customSku = requestedSku && String(requestedSku).trim() ? String(requestedSku).trim().toUpperCase() : '';
    if (customSku) {
      if (existingSkus.has(customSku)) {
        return NextResponse.json(
          { error: `Data Governance Lock: SKU '${customSku}' already exists.` },
          { status: 400 }
        );
      }
      finalSku = customSku;
    } else {
      for (let attempt = 0; attempt < 20; attempt++) {
        const seq = Math.floor(100 + Math.random() * 900);
        const candidate = `LQ-${catCode}-${seq}`;
        if (!existingSkus.has(candidate)) { finalSku = candidate; break; }
      }
      if (!finalSku) finalSku = `LQ-${catCode}-${Date.now().toString().slice(-6)}`;
    }

    const finalBarcode = has(barcode) ? cleanText(barcode) : `93123450${Math.floor(10000 + Math.random() * 89999)}`;
    const finalStatus = ['ACTIVE', 'DRAFT', 'DISCONTINUED'].includes(status) ? status : 'ACTIVE';

    const duplicateBarcode = existingItems.find((i) => i.barcode === finalBarcode);
    if (duplicateBarcode) {
      return NextResponse.json(
        { error: `Data Governance Lock: Duplicate Barcode '${finalBarcode}' already exists.` },
        { status: 400 }
      );
    }

    if (catObj) {
      const duplicateName = existingItems.find(
        (i) => i.categoryId === catObj.id && i.itemName.toLowerCase() === cleanText(itemName).toLowerCase()
      );
      if (duplicateName) {
        return NextResponse.json(
          { error: `Data Governance Lock: An item named '${cleanText(itemName)}' already exists under '${catObj.name}'.` },
          { status: 400 }
        );
      }
    }

    const itemId = `item_${Date.now()}`;

    // Resolve vendor ownership. Prefer a directly-supplied vendorId over a name lookup —
    // the UI now sends the actual DB id when a vendor is selected from the dropdown.
    let resolvedVendorId: string | null = null;
    let resolvedVendorName: string | undefined = undefined;

    if (bodyVendorId && String(bodyVendorId).trim()) {
      resolvedVendorId = String(bodyVendorId).trim();
      const vendor = await prisma.vendor.findUnique({ where: { id: resolvedVendorId }, select: { companyName: true } });
      resolvedVendorName = vendor?.companyName || undefined;
      if (!vendor) return NextResponse.json({ error: 'Selected vendor not found.' }, { status: 400 });
    } else if (primaryVendorName && String(primaryVendorName).trim()) {
      resolvedVendorName = String(primaryVendorName).trim();
      resolvedVendorId = await resolveVendorIdByCompanyName(resolvedVendorName);
    }

    const finalStoreImages = Array.isArray(storeImages) ? storeImages.filter((s: any) => typeof s === 'string' && s) : [];
    if (publishToStore === true) {
      const publishError = validateStorePublish({
        vendorId: resolvedVendorId,
        sellingPrice: selling,
        storeDescription,
        storeImages: finalStoreImages,
      });
      if (publishError) {
        return NextResponse.json({ error: publishError }, { status: 400 });
      }
    }

    const newItem = await createItemMasterRecord({
      id: itemId,
      sku: finalSku,
      barcode: finalBarcode,
      itemName: cleanText(itemName),
      description: (description || '').trim(),
      costPrice: cost,
      sellingPrice: selling,
      moq: parsedMoq,
      status: finalStatus,
      vendorId: resolvedVendorId,
      categoryId: catObj ? catObj.id : null,
      uomId: uomObj ? uomObj.id : null,
      imageUrl: imageUrl || '',
      publishToStore: publishToStore === true,
      storeDescription: (storeDescription || '').trim(),
      storeImages: finalStoreImages,
      attributes: attributes && typeof attributes === 'object' ? attributes : {},
      statusHistory: [{ from: 'NEW', to: finalStatus, changedBy: user.email || 'Admin', changedAt: new Date().toISOString(), reason: 'Initial Item Master Registration' }],
      manufacturerCode: has(manufacturerCode) ? cleanText(manufacturerCode) : undefined,
      supplierItemCode: has(supplierItemCode) ? cleanText(supplierItemCode) : undefined,
      supplierEmail: has(supplierEmail) ? cleanText(supplierEmail).toLowerCase() : undefined,
      leadTimeDays: has(leadTimeDays) ? Number(leadTimeDays) : undefined,
      mrq: has(mrq) ? Number(mrq) : undefined,
      serialTracked: serialTracked === true,
      batchTracked: batchTracked === true,
      warrantyPeriodMonths: has(warrantyPeriodMonths) ? Number(warrantyPeriodMonths) : undefined,
      warrantyStartRule: warrantyStartRule || 'DELIVERY_DATE',
      taxPercent: has(taxPercent) ? Number(taxPercent) : undefined,
    });

    await syncVendorSourcing({
      sku: finalSku,
      itemName: newItem.itemName,
      moq: parsedMoq,
      primary: resolvedVendorName ? { vendorName: resolvedVendorName, cost } : undefined,
      additionalVendors,
    });

    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: 'ITEM_MASTER_CREATED',
      module: 'MASTER_DATA_MDM',
      targetId: itemId,
      payloadJson: { itemName: newItem.itemName, sku: finalSku, barcode: finalBarcode },
    }).catch(() => {});

    return NextResponse.json({ success: true, item: newItem });
  } catch (error: any) {
    return NextResponse.json({ error: 'Failed to create item master.' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (user?.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Only the Platform Owner can edit items.' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }
    const {
      id,
      itemName,
      barcode,
      costPrice,
      sellingPrice,
      moq,
      status,
      description,
      categoryId,
      uomId,
      attributes,
      imageUrl,
      publishToStore,
      storeDescription,
      storeImages,
      manufacturerCode,
      supplierItemCode,
      supplierEmail,
      leadTimeDays,
      mrq,
      serialTracked,
      batchTracked,
      warrantyPeriodMonths,
      warrantyStartRule,
      taxPercent,
    } = body;

    if (!id || typeof id !== 'string') {
      return NextResponse.json({ error: 'Item ID required.' }, { status: 400 });
    }

    const persistentProducts = await loadPersistentProducts();
    const item = persistentProducts[id];
    if (!item) {
      return NextResponse.json({ error: 'Item not found.' }, { status: 404 });
    }

    const fieldError = itemBodyError(body, false, has(barcode) && cleanText(barcode) !== item.barcode);
    if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

    const cost = costPrice !== undefined ? parseFloat(costPrice) : item.costPrice;
    const selling = sellingPrice !== undefined ? parseFloat(sellingPrice) : item.sellingPrice;
    const parsedMoq = has(moq) ? parseInt(moq, 10) : (item.moq || 1);

    if (selling < cost) {
      return NextResponse.json(
        { error: `Data Governance Lock: Selling price ($${selling.toFixed(2)}) cannot be lower than cost price ($${cost.toFixed(2)}).` },
        { status: 400 }
      );
    }

    // SKU is system-generated at creation and immutable thereafter — never accepted from
    // the client on edit.
    const cleanSku = item.sku;
    const cleanBarcode = has(barcode) ? cleanText(barcode) : item.barcode;
    const existingItems = Object.values(persistentProducts);

    if (cleanBarcode && cleanBarcode !== item.barcode) {
      const dupBarcode = existingItems.find((i) => i.id !== id && i.barcode === cleanBarcode);
      if (dupBarcode) {
        return NextResponse.json({ error: `Data Governance Lock: Duplicate Barcode '${cleanBarcode}' already exists.` }, { status: 400 });
      }
    }

    // Category Lookup
    const categories = await loadCategories();
    const catObj = categories.find((c) => c.id === categoryId || c.slug === categoryId);

    // UOM Lookup
    const uoms = await loadUOMs();
    const uomObj = uoms.find((u) => u.id === uomId || u.code === uomId);
    if (has(categoryId) && !catObj) return NextResponse.json({ error: 'Selected category not found.' }, { status: 400 });
    if (has(uomId) && !uomObj) return NextResponse.json({ error: 'Selected unit of measure not found.' }, { status: 400 });

    const patch: Parameters<typeof updateItemMasterRecord>[1] = {
      itemName: has(itemName) ? cleanText(itemName) : item.itemName,
      sku: cleanSku,
      barcode: cleanBarcode,
      costPrice: cost,
      sellingPrice: selling,
      moq: parsedMoq,
    };

    const oldStatus = item.status;
    let nextStatusHistory = item.statusHistory;
    if (status && status !== oldStatus) {
      patch.status = status;
      nextStatusHistory = [
        ...(item.statusHistory || []),
        { from: oldStatus, to: status, changedBy: user.email || 'User', changedAt: new Date().toISOString(), reason: 'Status updated via MDM Console' },
      ];
      patch.statusHistory = nextStatusHistory;
    }

    if (description !== undefined) patch.description = (description || '').trim();
    if (body.vendorId !== undefined || body.vendorEmail !== undefined) {
      const vendor = await resolveVendorById(body.vendorId, body.vendorEmail);
      if (vendor) patch.vendorId = vendor.id;
    }
    if (imageUrl !== undefined) patch.imageUrl = imageUrl;
    if (attributes && typeof attributes === 'object') patch.attributes = attributes;

    const nextStoreDescription = storeDescription !== undefined ? (storeDescription || '').trim() : item.storeDescription;
    const nextStoreImages = storeImages !== undefined
      ? (Array.isArray(storeImages) ? storeImages.filter((s: any) => typeof s === 'string' && s) : [])
      : (item.storeImages || []);
    const nextPublishToStore = publishToStore !== undefined ? publishToStore === true : !!item.publishToStore;

    if (nextPublishToStore) {
      const publishError = validateStorePublish({
        vendorId: patch.vendorId !== undefined ? patch.vendorId : item.vendorId,
        sellingPrice: selling,
        storeDescription: nextStoreDescription,
        storeImages: nextStoreImages,
      });
      if (publishError) {
        return NextResponse.json({ error: publishError }, { status: 400 });
      }
    }
    patch.storeDescription = nextStoreDescription;
    patch.storeImages = nextStoreImages;
    patch.publishToStore = nextPublishToStore;
    if (catObj) patch.categoryId = catObj.id;
    if (uomObj) patch.uomId = uomObj.id;
    if (manufacturerCode !== undefined) patch.manufacturerCode = has(manufacturerCode) ? cleanText(manufacturerCode) : undefined;
    if (supplierItemCode !== undefined) patch.supplierItemCode = has(supplierItemCode) ? cleanText(supplierItemCode) : undefined;
    if (supplierEmail !== undefined) patch.supplierEmail = has(supplierEmail) ? cleanText(supplierEmail).toLowerCase() : undefined;
    if (leadTimeDays !== undefined) patch.leadTimeDays = Number(leadTimeDays);
    if (mrq !== undefined) patch.mrq = Number(mrq);
    if (serialTracked !== undefined) patch.serialTracked = serialTracked === true;
    if (batchTracked !== undefined) patch.batchTracked = batchTracked === true;
    if (warrantyPeriodMonths !== undefined) patch.warrantyPeriodMonths = Number(warrantyPeriodMonths);
    if (warrantyStartRule !== undefined) patch.warrantyStartRule = warrantyStartRule;
    if (taxPercent !== undefined) patch.taxPercent = Number(taxPercent);

    const updated = await updateItemMasterRecord(id, patch);
    if (!updated) return NextResponse.json({ error: 'Item not found.' }, { status: 404 });

    const primaryVendorId = patch.vendorId !== undefined ? patch.vendorId : item.vendorId;
    const primaryVendor = primaryVendorId ? await resolveVendorById(primaryVendorId) : null;
    await syncVendorSourcing({
      sku: updated.sku,
      itemName: updated.itemName,
      moq: parsedMoq,
      primary: primaryVendor ? { vendorName: primaryVendor.companyName, cost } : undefined,
      additionalVendors: body.additionalVendors,
    });

    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: 'ITEM_MASTER_UPDATED',
      module: 'MASTER_DATA_MDM',
      targetId: id,
    }).catch(() => {});

    return NextResponse.json({ success: true, item: updated });
  } catch (error: any) {
    return NextResponse.json({ error: 'Failed to update item.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (user?.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Only the Platform Owner can delete items.' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'Item ID required.' }, { status: 400 });
  }

  try {
    const ok = await deleteItemMasterRecord(id);
    if (!ok) return NextResponse.json({ error: 'Item not found.' }, { status: 404 });
  } catch (error: any) {
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { error: "This item has stock, order or ledger history, so it can't be deleted. Set its status to Discontinued instead." },
        { status: 409 }
      );
    }
    console.error('Item delete failed:', error?.message);
    return NextResponse.json({ error: 'The item could not be deleted. Try again.' }, { status: 500 });
  }

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'ITEM_MASTER_DELETED',
    module: 'MASTER_DATA_MDM',
    targetId: id,
  }).catch(() => {});

  return NextResponse.json({ success: true });
}
