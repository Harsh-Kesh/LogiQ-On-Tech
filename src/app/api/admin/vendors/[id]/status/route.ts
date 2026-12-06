import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logAuditEvent } from '@/lib/audit';
import { sendVendorApprovalEmail, sendVendorRejectionEmail } from '@/lib/email';
import { cleanText, textError } from '@/lib/validation';

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  PENDING: ['UNDER_REVIEW', 'REJECTED', 'APPROVED'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'PENDING'],
  APPROVED: ['SUSPENDED', 'UNDER_REVIEW', 'REJECTED'],
  SUSPENDED: ['APPROVED', 'REJECTED', 'UNDER_REVIEW'],
  REJECTED: ['PENDING', 'UNDER_REVIEW', 'APPROVED'],
};

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const adminUser = session?.user as any;

  if (!adminUser || adminUser.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 403 });
  }

  const vendorId = params.id;
  const body = await req.json().catch(() => null);
  const targetStatus = body?.targetStatus;

  if (!targetStatus || typeof targetStatus !== 'string' || !Object.keys(ALLOWED_TRANSITIONS).includes(targetStatus)) {
    return NextResponse.json({ error: 'Invalid target status provided.' }, { status: 400 });
  }
  if (body.rejectionReason !== undefined && body.rejectionReason !== null && typeof body.rejectionReason !== 'string') {
    return NextResponse.json({ error: 'Rejection reason must be text.' }, { status: 400 });
  }
  const rejectionReason = cleanText(body.rejectionReason) || undefined;
  const reasonError = textError(rejectionReason || '', 'Rejection reason', { required: false, min: 5, max: 500 });
  if (reasonError) return NextResponse.json({ error: reasonError }, { status: 400 });

  const dbVendor = await prisma.vendor.findFirst({
    where: { OR: [{ id: vendorId }, { userId: vendorId.replace('vnd_', '') }] },
    include: { user: true },
  });

  if (!dbVendor) {
    return NextResponse.json({ error: 'Vendor not found.' }, { status: 404 });
  }

  const currentStatus = dbVendor.status;
  // Write to the supplier's real mailbox: owner-created suppliers have a placeholder
  // login address (supplier-…@internal.logiqon.app) that nobody reads.
  const loginEmail = dbVendor.user?.email || '';
  const vendorEmail = dbVendor.poEmail || dbVendor.apEmail || (/@internal\.logiqon\.app$/i.test(loginEmail) ? '' : loginEmail);
  const companyName = dbVendor.companyName || '';

  const allowedTargets = ALLOWED_TRANSITIONS[currentStatus];
  if (allowedTargets && !allowedTargets.includes(targetStatus)) {
    return NextResponse.json({ error: `Invalid transition from ${currentStatus} to ${targetStatus}.` }, { status: 400 });
  }

  await prisma.vendor.update({
    where: { id: dbVendor.id },
    data: {
      status: targetStatus as any,
      rejectionReason: targetStatus === 'REJECTED' ? rejectionReason || 'Failed compliance evaluation' : null,
      approvedAt: targetStatus === 'APPROVED' ? new Date() : dbVendor.approvedAt,
    },
  });

  if (targetStatus === 'APPROVED') {
    await prisma.complianceDoc.updateMany({
      where: { vendorId: dbVendor.id, status: 'PENDING' },
      data: { status: 'APPROVED' },
    }).catch(() => {});
  }

  if (targetStatus === 'SUSPENDED') {
    await prisma.user.update({ where: { id: dbVendor.userId }, data: { isSuspended: true } }).catch(() => {});
  } else if (targetStatus === 'APPROVED' && dbVendor.user?.isSuspended) {
    await prisma.user.update({ where: { id: dbVendor.userId }, data: { isSuspended: false } }).catch(() => {});
  }

  let emailResult: any = null;
  if (vendorEmail) {
    if (targetStatus === 'APPROVED') {
      emailResult = await sendVendorApprovalEmail(vendorEmail, companyName).catch(() => null);
    } else if (targetStatus === 'REJECTED') {
      emailResult = await sendVendorRejectionEmail(vendorEmail, companyName, rejectionReason || 'Compliance documentation verification failed').catch(() => null);
    }
  }

  await logAuditEvent({
    userId: adminUser.id,
    role: adminUser.role,
    action: `VENDOR_STATUS_TRANSITION_${targetStatus}`,
    module: 'VENDOR_MANAGEMENT',
    targetId: vendorId,
    payloadJson: {
      companyName,
      vendorEmail,
      fromStatus: currentStatus,
      toStatus: targetStatus,
      rejectionReason,
      emailDispatched: emailResult ? emailResult.success : false,
      emailMode: emailResult ? emailResult.mode : 'logged',
    },
  }).catch(() => {});

  return NextResponse.json({
    success: true,
    message: targetStatus === 'APPROVED'
      ? (vendorEmail ? `Supplier approved. Confirmation emailed to ${vendorEmail}.` : 'Supplier approved. No email sent: add a PO or accounts email to notify them.')
      : targetStatus === 'REJECTED'
      ? (vendorEmail ? `Supplier rejected. Notice emailed to ${vendorEmail}.` : 'Supplier rejected. No email sent: no supplier email on file.')
      : `Vendor status updated to ${targetStatus}.`,
    vendor: {
      id: vendorId,
      status: targetStatus,
      rejectionReason: targetStatus === 'REJECTED' ? rejectionReason : null,
    },
    emailDispatchedTo: vendorEmail,
  });
}
