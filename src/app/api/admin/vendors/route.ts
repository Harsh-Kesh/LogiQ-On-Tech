import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkAbnAcnCompliance } from '@/lib/vendor-metrics';
import bcrypt from 'bcryptjs';
import { cleanText, textError, emailError, isValidAbnAcn } from '@/lib/validation';

const present = (v: unknown) => v !== undefined && v !== null && String(v).trim() !== '';
const BANK_FIELDS = ['bankBsb', 'bankAccountNumber', 'bankAccountName'] as const;

// Same rules as the Supplier Master form. On update only fields present in the body are checked.
function supplierFieldError(body: any, creating: boolean): string | null {
  for (const [k, v] of Object.entries(body)) {
    if (v !== undefined && v !== null && typeof v !== 'string') return `${k} must be text.`;
  }
  if (creating) {
    const e = textError(cleanText(body.companyName), 'Company name', { min: 2, max: 200 });
    if (e) return e;
    if (present(body.abnAcn)) {
      const abn = isValidAbnAcn(cleanText(body.abnAcn));
      if (!abn.valid) return abn.message || 'Invalid ABN/ACN.';
    }
  }
  if (creating || body.poEmail !== undefined) {
    const e = emailError(cleanText(body.poEmail), { required: creating });
    if (e) return `PO email: ${e}`;
  }
  if (present(body.apEmail)) {
    const e = emailError(cleanText(body.apEmail));
    if (e) return `AP email: ${e}`;
  }
  const textRules: Array<[string, string, number]> = [
    ['businessRegisteredAddress', 'Registered business address', 300],
    ['paymentTerms', 'Payment terms', 50],
    ['bankAccountName', 'Account name', 100],
    ['myobContactId', 'MYOB contact ID', 100],
  ];
  for (const [k, label, max] of textRules) {
    const e = textError(cleanText(body[k]), label, { required: false, max });
    if (e) return e;
  }
  if (present(body.currency) && !/^[A-Z]{3}$/i.test(cleanText(body.currency))) return 'Currency must be a 3-letter code, e.g. AUD.';
  if (present(body.bankBsb) && !/^\d{3}-?\d{3}$/.test(cleanText(body.bankBsb))) return 'BSB must be 6 digits, e.g. 063-000.';
  if (present(body.bankAccountNumber) && !/^\d{6,10}$/.test(cleanText(body.bankAccountNumber).replace(/[\s-]/g, ''))) {
    return 'Account number must be 6-10 digits.';
  }
  // Partial bank details can't be paid to — require all three or none (when all three are being set).
  if (BANK_FIELDS.every((k) => creating || body[k] !== undefined)) {
    const filled = BANK_FIELDS.filter((k) => present(body[k])).length;
    if (filled > 0 && filled < 3) return 'Enter the BSB, account number and account name together, or leave all three blank.';
  }
  return null;
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!user || user.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get('status');
  const searchQuery = searchParams.get('search')?.toLowerCase() || '';

  const dbVendorUsers = await prisma.user.findMany({
    where: { role: 'VENDOR' },
    include: {
      vendor: {
        include: {
          docs: { orderBy: { uploadedAt: 'desc' } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  let allVendors = dbVendorUsers.map((u) => {
    const v = u.vendor;
    const compliance = checkAbnAcnCompliance(v?.abnAcn || '');
    return {
      id: v?.id || `vnd_${u.id}`,
      companyName: v?.companyName || '',
      abnAcn: v?.abnAcn || '',
      businessRegisteredAddress: v?.businessRegisteredAddress || '',
      businessLocation: v?.businessLocation || '',
      abnAcnVerified: compliance.verified,
      abnAcnMessage: compliance.message,
      status: v?.status || 'PENDING',
      rejectionReason: v?.rejectionReason,
      userId: u.id,
      user: { id: u.id, email: u.email, fullName: u.fullName, isSuspended: u.isSuspended },
      createdAt: (v?.createdAt || u.createdAt).toISOString(),
      docs: v?.docs || [],
      poEmail: v?.poEmail || null,
      apEmail: v?.apEmail || null,
      paymentTerms: v?.paymentTerms || null,
      currency: v?.currency || 'AUD',
      bankBsb: v?.bankBsb || null,
      bankAccountNumber: v?.bankAccountNumber || null,
      bankAccountName: v?.bankAccountName || null,
      myobContactId: v?.myobContactId || null,
    };
  });

  if (statusFilter && statusFilter !== 'ALL') {
    allVendors = allVendors.filter((v) => v.status === statusFilter);
  }

  if (searchQuery) {
    allVendors = allVendors.filter(
      (v) =>
        (v.companyName || '').toLowerCase().includes(searchQuery) ||
        (v.abnAcn || '').toLowerCase().includes(searchQuery) ||
        (v.user?.email || '').toLowerCase().includes(searchQuery) ||
        (v.user?.fullName || '').toLowerCase().includes(searchQuery)
    );
  }

  return NextResponse.json({ vendors: allVendors });
}

export async function PUT(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!user || user.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  const { vendorId, poEmail, apEmail, businessRegisteredAddress, paymentTerms, currency, bankBsb, bankAccountNumber, bankAccountName, myobContactId } = body;
  if (!vendorId || typeof vendorId !== 'string') return NextResponse.json({ error: 'vendorId required' }, { status: 400 });
  const fieldError = supplierFieldError({ poEmail, apEmail, businessRegisteredAddress, paymentTerms, currency, bankBsb, bankAccountNumber, bankAccountName, myobContactId }, false);
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  const clean = (v: unknown) => cleanText(v) || null;
  const data: any = {};
  if (poEmail !== undefined) data.poEmail = clean(poEmail)?.toLowerCase() ?? null;
  if (apEmail !== undefined) data.apEmail = clean(apEmail)?.toLowerCase() ?? null;
  if (businessRegisteredAddress !== undefined) data.businessRegisteredAddress = clean(businessRegisteredAddress);
  if (paymentTerms !== undefined) data.paymentTerms = clean(paymentTerms);
  if (currency !== undefined) data.currency = clean(currency)?.toUpperCase() || 'AUD';
  if (bankBsb !== undefined) data.bankBsb = clean(bankBsb);
  if (bankAccountNumber !== undefined) data.bankAccountNumber = clean(bankAccountNumber);
  if (bankAccountName !== undefined) data.bankAccountName = clean(bankAccountName);
  if (myobContactId !== undefined) data.myobContactId = clean(myobContactId);

  try {
    const updated = await prisma.vendor.update({ where: { id: vendorId }, data });
    return NextResponse.json({ success: true, vendor: updated });
  } catch {
    return NextResponse.json({ error: 'Supplier not found.' }, { status: 404 });
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!user || user.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  const {
    companyName, abnAcn, poEmail, apEmail,
    businessRegisteredAddress, paymentTerms, currency,
    bankBsb, bankAccountNumber, bankAccountName, myobContactId,
  } = body;

  // Only the platform owner ever logs in to manage suppliers — there is no supplier
  // self-service portal — so company name and PO email are the only real requirements.
  // Everything else (ABN/ACN, address, payment terms, bank details) can be added later.
  if (!cleanText(companyName)) return NextResponse.json({ error: 'Company name is required.' }, { status: 400 });
  if (!cleanText(poEmail)) return NextResponse.json({ error: 'PO email is required.' }, { status: 400 });
  const fieldError = supplierFieldError({
    companyName, abnAcn, poEmail, apEmail, businessRegisteredAddress, paymentTerms, currency,
    bankBsb, bankAccountNumber, bankAccountName, myobContactId,
  }, true);
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  // Vendor requires a linked User record (schema constraint) even though suppliers
  // never log in themselves — generate both silently so the owner never has to think
  // about it. A unique placeholder avoids any collision with real accounts.
  const placeholderSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const loginEmail = `supplier-${placeholderSuffix}@internal.logiqon.app`;
  const contactName = `${cleanText(companyName)} (Supplier Contact)`;

  let finalAbnAcn = abnAcn?.trim();
  if (finalAbnAcn) {
    const existingAbn = await prisma.vendor.findUnique({ where: { abnAcn: finalAbnAcn } });
    if (existingAbn) return NextResponse.json({ error: 'A supplier with this ABN/ACN already exists.' }, { status: 409 });
  } else {
    finalAbnAcn = `PENDING-${placeholderSuffix}`;
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);

  const newUser = await prisma.user.create({
    data: {
      email: loginEmail,
      fullName: contactName,
      role: 'VENDOR',
      passwordHash,
      vendor: {
        create: {
          companyName: cleanText(companyName),
          abnAcn: finalAbnAcn,
          status: 'APPROVED',
          approvedAt: new Date(),
          poEmail: cleanText(poEmail).toLowerCase() || null,
          apEmail: cleanText(apEmail).toLowerCase() || null,
          businessRegisteredAddress: cleanText(businessRegisteredAddress) || null,
          paymentTerms: cleanText(paymentTerms) || null,
          currency: cleanText(currency).toUpperCase() || 'AUD',
          bankBsb: bankBsb?.trim() || null,
          bankAccountNumber: bankAccountNumber?.trim() || null,
          bankAccountName: bankAccountName?.trim() || null,
          myobContactId: myobContactId?.trim() || null,
        },
      },
    },
    include: { vendor: true },
  });

  return NextResponse.json({ success: true, vendor: newUser.vendor }, { status: 201 });
}
