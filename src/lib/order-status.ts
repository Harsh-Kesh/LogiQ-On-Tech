import type { BadgeVariant } from '@/components/ui/Badge';

/** Shop order status → label + badge colour, shared by the console's order views. */
export const ORDER_STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  PENDING_PAYMENT: { label: 'Pending payment', variant: 'neutral' },
  PAID: { label: 'Paid', variant: 'sky' },
  SO_CREATED: { label: 'Order created', variant: 'sky' },
  PO_SENT: { label: 'PO sent', variant: 'indigo' },
  INVOICE_RECEIVED: { label: 'Invoice received', variant: 'indigo' },
  MATCH_PENDING: { label: 'Match pending', variant: 'amber' },
  MATCHED: { label: 'Matched', variant: 'teal' },
  MATCH_EXCEPTION: { label: 'Match exception', variant: 'danger' },
  BILL_CREATED: { label: 'Ready to dispatch', variant: 'teal' },
  PAYMENT_SCHEDULED: { label: 'Payment scheduled', variant: 'teal' },
  SUPPLIER_PAID: { label: 'Ready to dispatch', variant: 'teal' },
  DISPATCHED: { label: 'In transit', variant: 'amber' },
  FULFILLED: { label: 'Delivered', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'slate' },
};

export const orderStatus = (s: string) => ORDER_STATUS[s] || { label: s, variant: 'slate' as BadgeVariant };

/** Paid and not yet handed to the courier: the owner's working queue. */
export const OPEN_STATUSES = new Set([
  'PAID', 'SO_CREATED', 'PO_SENT', 'INVOICE_RECEIVED', 'MATCH_PENDING', 'MATCHED',
  'MATCH_EXCEPTION', 'BILL_CREATED', 'PAYMENT_SCHEDULED', 'SUPPLIER_PAID',
]);
