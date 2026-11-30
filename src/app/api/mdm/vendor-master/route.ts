import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import {
  loadVendorMasterData,
  createVendorMasterRecord,
  VendorMasterRecord,
} from '@/lib/vendor-master';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError, intError, moneyError, priceError } from '@/lib/validation';

const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9 ._\/-]*$/;

// FR-MD-004 Vendor Master pricing data

import { MDM_ROLES, isRoleIn } from '@/lib/api-auth';
function authorised(user: any) {
  return isRoleIn(user, MDM_ROLES);
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ records: await loadVendorMasterData() });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!authorised(user)) return NextResponse.json({ error: 'Unauthorized: Owner or MDM role required.' }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    const required: Array<keyof VendorMasterRecord> = ['vendorName', 'itemCode', 'itemDescription', 'costOfGoods', 'currency', 'moq', 'leadTimeDays', 'paymentTerms', 'incoterms'];
    for (const k of required) {
      if (body[k] === undefined || body[k] === null || body[k] === '') {
        return NextResponse.json({ error: `Field '${String(k)}' is required.` }, { status: 400 });
      }
    }

    const itemCode = cleanText(body.itemCode);
    const fieldError =
      textError(cleanText(body.vendorName), 'Vendor Name', { min: 2, max: 200 }) ||
      textError(itemCode, 'Item Code', { max: 50 }) ||
      (CODE_RE.test(itemCode) ? null : 'Item Code can only contain letters, numbers, spaces, dot, dash, slash or underscore.') ||
      textError(cleanText(body.itemDescription), 'Item Description', { max: 500 }) ||
      priceError(body.costOfGoods, 'Cost of Goods') ||
      (/^[A-Z]{3}$/i.test(cleanText(body.currency)) ? null : 'Currency must be a 3-letter code, e.g. AUD.') ||
      intError(body.moq, 'MOQ', 0, 1_000_000) ||
      intError(body.leadTimeDays, 'Lead Time (days)', 0, 365) ||
      textError(cleanText(body.paymentTerms), 'Payment Terms', { max: 50 }) ||
      textError(cleanText(body.incoterms), 'Incoterms', { max: 50 });
    if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

    const rec = await createVendorMasterRecord({
      vendorName: cleanText(body.vendorName),
      itemCode,
      itemDescription: cleanText(body.itemDescription),
      costOfGoods: Number(body.costOfGoods),
      currency: cleanText(body.currency).toUpperCase(),
      moq: Number(body.moq),
      leadTimeDays: Number(body.leadTimeDays),
      paymentTerms: cleanText(body.paymentTerms),
      incoterms: cleanText(body.incoterms),
    });

    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: 'VENDOR_MASTER_CREATED',
      module: 'MASTER_DATA_MDM',
      targetId: rec.id,
      payloadJson: rec,
    }).catch(() => {});

    return NextResponse.json({ success: true, record: rec });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Failed to create vendor master record.' }, { status: 500 });
  }
}
