// Sektor delivery status webhook — POST /api/webhooks/sektor
// Sektor calls this URL whenever an order's fulfilment status changes.
// Configure in Sektor portal: Webhook URL = https://yourdomain.com/api/webhooks/sektor
// Set SEKTOR_WEBHOOK_SECRET in Railway variables (production → web) to the secret Sektor provides.
// Without the secret the endpoint refuses every call (it emails customers, so it must be signed).
//
// Status progression Sektor sends:
//   PROCESSING       → order received by Sektor, being picked
//   DISPATCHED       → left Sektor warehouse, in transit
//   OUT_FOR_DELIVERY → with last-mile courier
//   DELIVERED        → confirmed delivered (a DISPATCHED order becomes FULFILLED via markDelivered)

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendTransactionalEmail, renderEmailShell, emailCallout } from '@/lib/email';
import { escapeHtml } from '@/lib/mail-helpers';
import { logAuditEvent } from '@/lib/audit';
import { markDelivered } from '@/lib/dispatch';
import crypto from 'crypto';

// Sektor signs every webhook with HMAC-SHA256 using the shared secret.
function verifySignature(body: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(body).digest('hex'));
  const given = Buffer.from(signature);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

const STATUS_LABELS: Record<string, string> = {
  PROCESSING: 'Processing — being prepared for dispatch',
  DISPATCHED: 'Dispatched — in transit to you',
  OUT_FOR_DELIVERY: 'Out for delivery — arriving today',
  DELIVERED: 'Delivered',
};

export async function POST(req: Request) {
  const rawBody = await req.text();
  const webhookSecret = process.env.SEKTOR_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: 'Sektor webhook is not configured' }, { status: 503 });
  }
  if (!verifySignature(rawBody, req.headers.get('x-sektor-signature'), webhookSecret)) {
    console.warn('[Sektor webhook] Invalid signature');
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // Sektor sends: { poNumber, sektorOrderId, status, trackingNumber, estimatedDelivery, updatedAt }
  const { poNumber, status, trackingNumber, updatedAt } = payload;
  if (typeof poNumber !== 'string' || typeof status !== 'string' || !poNumber || !status) {
    return NextResponse.json({ error: 'poNumber and status are required' }, { status: 400 });
  }

  const sfOrder = await prisma.storefrontOrder.findFirst({ where: { myobPoNumber: poNumber } });
  if (!sfOrder) {
    console.warn(`[Sektor webhook] No order found for PO ${poNumber}`);
    return NextResponse.json({ received: true, matched: false });
  }

  // Replays and repeated statuses change nothing and email nobody. A repeated DELIVERED
  // for an order still DISPATCHED is Sektor retrying after markDelivered failed: process it.
  const deliveryPending = status === 'DELIVERED' && sfOrder.status === 'DISPATCHED';
  if (!deliveryPending && sfOrder.sektorStatus === status && (!trackingNumber || trackingNumber === sfOrder.sektorTrackingNumber)) {
    return NextResponse.json({ received: true, matched: true, orderNumber: sfOrder.orderNumber, status, unchanged: true });
  }

  const parsedAt = updatedAt ? new Date(updatedAt) : null;
  const statusAt = parsedAt && !Number.isNaN(parsedAt.getTime()) ? parsedAt : new Date();

  await prisma.storefrontOrder.update({
    where: { id: sfOrder.id },
    data: {
      sektorStatus: status,
      sektorStatusUpdatedAt: statusAt,
      ...(typeof trackingNumber === 'string' && trackingNumber ? { sektorTrackingNumber: trackingNumber } : {}),
    },
  });

  let emailed = false;
  if (status === 'DELIVERED') {
    // Same path as the owner's "Mark delivered" and the tracking cron: FULFILLED, warranty dates, delivery email.
    if (sfOrder.status === 'DISPATCHED') {
      await markDelivered(sfOrder.id, { deliveredAt: statusAt, source: 'courier' });
      emailed = true;
    }
  } else if (STATUS_LABELS[status]) {
    const statusLabel = STATUS_LABELS[status];
    const tracking = typeof trackingNumber === 'string' && trackingNumber ? escapeHtml(trackingNumber) : '';
    const html = renderEmailShell({
      eyebrow: 'Order Update',
      heading: statusLabel,
      subheading: `Order ${sfOrder.orderNumber}`,
      bodyHtml: `
        <p>Hi <strong>${escapeHtml(sfOrder.customerName)}</strong>, here's an update on your order.</p>
        ${emailCallout(
          `<strong style="display:block;font-size:14px;margin-bottom:${tracking ? '6px' : '0'}">${statusLabel}</strong>${tracking ? `Tracking: <strong>${tracking}</strong>` : ''}`
        )}
        <p style="margin:0;font-size:13px;color:#64748b">Thank you for your business.</p>`,
    });
    const res = await sendTransactionalEmail({
      to: sfOrder.customerEmail,
      subject: `Order Update — ${sfOrder.orderNumber} — ${statusLabel.split('—')[0].trim()}`,
      html,
      orderId: sfOrder.id,
    }).catch((err) => {
      console.warn('[Sektor webhook] Status email failed:', err);
      return { success: false };
    });
    emailed = !!res.success;
  }

  await logAuditEvent({
    action: 'SEKTOR_STATUS_UPDATE',
    module: 'GOVERNANCE',
    targetId: sfOrder.id,
    payloadJson: { orderNumber: sfOrder.orderNumber, status, trackingNumber, emailed },
  }).catch(() => {});

  return NextResponse.json({ received: true, matched: true, orderNumber: sfOrder.orderNumber, status });
}
