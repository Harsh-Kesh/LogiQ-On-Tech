import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadCustomerMasterData, createCustomerMasterBatch } from '@/lib/customer-master';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError, intError, moneyError, priceError } from '@/lib/validation';

import { MDM_ROLES, isRoleIn } from '@/lib/api-auth';
function authorised(user: any) {
  return isRoleIn(user, MDM_ROLES);
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ records: await loadCustomerMasterData() });
}

const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9 ._\/-]*$/;

function codeError(value: string, label: string, required = true): string | null {
  const e = textError(value, label, { required, max: 50 });
  if (e || !value) return e;
  return CODE_RE.test(value) ? null : `${label} can only contain letters, numbers, spaces, dot, dash, slash or underscore.`;
}

class FieldError extends Error {}

function parseLine(body: any) {
  if (!body || typeof body !== 'object') throw new FieldError('Each item line must be an object.');
  const required = ['itemCode', 'itemDescription', 'sellingPrice', 'moq', 'incoterms'];
  for (const k of required) {
    if (body[k] === undefined || body[k] === null || body[k] === '') {
      throw new FieldError(`Field '${k}' is required for item '${body.itemCode || '(unnamed)'}'.`);
    }
  }
  const label = cleanText(body.itemCode).slice(0, 50);
  const err =
    codeError(cleanText(body.itemCode), 'Item Code') ||
    codeError(cleanText(body.customerItemCode), 'Customer Item Code', false) ||
    textError(cleanText(body.itemDescription), 'Item Description', { max: 500 }) ||
    priceError(body.sellingPrice, 'Selling Price') ||
    intError(body.moq, 'MOQ', 0, 1_000_000) ||
    textError(cleanText(body.incoterms), 'Incoterms', { max: 50 });
  if (err) throw new FieldError(`${err} (item '${label}')`);
  const sellingPrice = Number(body.sellingPrice);
  const moq = Number(body.moq);

  return {
    itemCode: cleanText(body.itemCode),
    customerItemCode: body.customerItemCode ? cleanText(body.customerItemCode) : undefined,
    itemDescription: cleanText(body.itemDescription),
    sellingPrice,
    moq,
    incoterms: cleanText(body.incoterms),
  };
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!authorised(user)) return NextResponse.json({ error: 'Unauthorized: Owner or MDM role required.' }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    if (!body.customerName) return NextResponse.json({ error: `Field 'customerName' is required.` }, { status: 400 });
    if (!body.currency) return NextResponse.json({ error: `Field 'currency' is required.` }, { status: 400 });
    if (!body.paymentTerms) return NextResponse.json({ error: `Field 'paymentTerms' is required.` }, { status: 400 });
    if (body.leadTimeDays === undefined || body.leadTimeDays === null || body.leadTimeDays === '') {
      return NextResponse.json({ error: `Field 'leadTimeDays' is required.` }, { status: 400 });
    }
    const headerError =
      textError(cleanText(body.customerName), 'Customer Name', { min: 2, max: 200 }) ||
      (/^[A-Z]{3}$/.test(cleanText(body.currency).toUpperCase()) ? null : 'Currency must be a 3-letter code, e.g. AUD.') ||
      textError(cleanText(body.paymentTerms), 'Payment Terms', { max: 50 }) ||
      intError(body.leadTimeDays, 'Lead Time (days)', 0, 365);
    if (headerError) return NextResponse.json({ error: headerError }, { status: 400 });
    const leadTimeDaysNum = Number(body.leadTimeDays);

    // A customer can be added with any number of item price agreements in one go —
    // the customer identity/terms are entered once and shared across every line, so
    // the same customer can never end up fragmented across mismatched records.
    const lineInputs: any[] = Array.isArray(body.lines) && body.lines.length > 0 ? body.lines : [body];
    if (lineInputs.length > 200) return NextResponse.json({ error: 'A maximum of 200 item lines can be added at once.' }, { status: 400 });
    let parsedLines: ReturnType<typeof parseLine>[];
    try {
      parsedLines = lineInputs.map(parseLine);
    } catch (e: any) {
      if (e instanceof FieldError) return NextResponse.json({ error: e.message }, { status: 400 });
      throw e;
    }

    const { records, matchedExistingCustomer } = await createCustomerMasterBatch({
      customerName: cleanText(body.customerName),
      currency: cleanText(body.currency).toUpperCase(),
      paymentTerms: cleanText(body.paymentTerms),
      leadTimeDays: leadTimeDaysNum,
      lines: parsedLines,
    });

    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: 'CUSTOMER_MASTER_CREATED',
      module: 'MASTER_DATA_MDM',
      targetId: records[0].id,
      payloadJson: { customerName: records[0].customerName, itemCount: records.length, itemCodes: records.map((r) => r.itemCode), matchedExistingCustomer },
    }).catch(() => {});

    return NextResponse.json({ success: true, record: records[0], records, matchedExistingCustomer });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Failed to create customer master record.' }, { status: 500 });
  }
}
