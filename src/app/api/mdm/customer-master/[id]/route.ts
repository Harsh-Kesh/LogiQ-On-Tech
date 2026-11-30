import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { updateCustomerMasterRecord, deleteCustomerMasterRecord } from '@/lib/customer-master';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError, intError, moneyError, priceError } from '@/lib/validation';

const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9 ._\/-]*$/;
const codeError = (v: string, label: string, required: boolean) =>
  textError(v, label, { required, max: 50 }) || (v && !CODE_RE.test(v) ? `${label} can only contain letters, numbers, spaces, dot, dash, slash or underscore.` : null);

// Rule per editable field; only fields present in the PUT body are checked.
const TEXT_RULES: Record<string, (v: string) => string | null> = {
  customerName: (v) => textError(v, 'Customer Name', { min: 2, max: 200 }),
  itemCode: (v) => codeError(v, 'Item Code', true),
  customerItemCode: (v) => codeError(v, 'Customer Item Code', false),
  itemDescription: (v) => textError(v, 'Item Description', { max: 500 }),
  currency: (v) => (/^[A-Z]{3}$/i.test(v) ? null : 'Currency must be a 3-letter code, e.g. AUD.'),
  paymentTerms: (v) => textError(v, 'Payment Terms', { max: 50 }),
  incoterms: (v) => textError(v, 'Incoterms', { max: 50 }),
};
const NUMBER_RULES: Record<string, (v: unknown) => string | null> = {
  sellingPrice: (v) => priceError(v, 'Selling Price'),
  moq: (v) => intError(v, 'MOQ', 0, 1_000_000),
  leadTimeDays: (v) => intError(v, 'Lead Time (days)', 0, 365),
};

import { MDM_ROLES, isRoleIn } from '@/lib/api-auth';
function authorised(user: any) {
  return isRoleIn(user, MDM_ROLES);
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!authorised(user)) return NextResponse.json({ error: 'Unauthorized: Owner or MDM role required.' }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    const patch: any = {};
    for (const [k, rule] of Object.entries(TEXT_RULES)) {
      if (body[k] === undefined) continue;
      const v = cleanText(body[k]);
      const err = rule(v);
      if (err) return NextResponse.json({ error: err }, { status: 400 });
      patch[k] = v;
    }
    for (const [k, rule] of Object.entries(NUMBER_RULES)) {
      if (body[k] === undefined) continue;
      const err = rule(body[k]);
      if (err) return NextResponse.json({ error: err }, { status: 400 });
      patch[k] = Number(body[k]);
    }
    if (patch.currency) patch.currency = patch.currency.toUpperCase();

    const rec = await updateCustomerMasterRecord(params.id, patch);
    if (!rec) return NextResponse.json({ error: 'Record not found.' }, { status: 404 });

    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: 'CUSTOMER_MASTER_UPDATED',
      module: 'MASTER_DATA_MDM',
      targetId: params.id,
      payloadJson: patch,
    }).catch(() => {});

    return NextResponse.json({ success: true, record: rec });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Failed to update record.' }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!authorised(user)) return NextResponse.json({ error: 'Unauthorized: Owner or MDM role required.' }, { status: 403 });

  const ok = await deleteCustomerMasterRecord(params.id);
  if (!ok) return NextResponse.json({ error: 'Record not found.' }, { status: 404 });

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'CUSTOMER_MASTER_DELETED',
    module: 'MASTER_DATA_MDM',
    targetId: params.id,
  }).catch(() => {});

  return NextResponse.json({ success: true });
}
