import { auAddressErrors, auPhoneError, cleanText, emailError, formatAuAddress, personNameError, intError } from './validation';

// One set of rules for the checkout form, used by the page (instant feedback) and by
// /api/checkout/stripe-session (the real gate — never trust the browser).

export interface CheckoutForm {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  line1: string;
  line2: string;
  suburb: string;
  state: string;
  postcode: string;
}

export type CheckoutErrors = Partial<Record<keyof CheckoutForm, string>>;

export const MAX_CART_LINES = 40;
export const MAX_LINE_QTY = 999;

export function cleanCheckoutForm(raw: any): CheckoutForm {
  return {
    customerName: cleanText(raw?.customerName),
    customerEmail: cleanText(raw?.customerEmail).toLowerCase(),
    customerPhone: cleanText(raw?.customerPhone),
    line1: cleanText(raw?.line1),
    line2: cleanText(raw?.line2),
    suburb: cleanText(raw?.suburb),
    state: cleanText(raw?.state).toUpperCase(),
    postcode: cleanText(raw?.postcode),
  };
}

export function checkoutErrors(f: CheckoutForm): CheckoutErrors {
  const e: CheckoutErrors = {};
  const name = personNameError(f.customerName, 'Full name');
  if (name) e.customerName = name;
  else if (!/\S\s+\S/.test(f.customerName)) e.customerName = 'Enter your first and last name.';
  const email = emailError(f.customerEmail);
  if (email) e.customerEmail = email;
  // Couriers need a contact number for delivery.
  const phone = auPhoneError(f.customerPhone, { required: true });
  if (phone) e.customerPhone = phone;
  Object.assign(e, auAddressErrors({ line1: f.line1, line2: f.line2, suburb: f.suburb, state: f.state, postcode: f.postcode }));
  return e;
}

export function checkoutAddress(f: CheckoutForm): string {
  return formatAuAddress({ line1: f.line1, line2: f.line2, suburb: f.suburb, state: f.state, postcode: f.postcode });
}

/** Validates cart lines and merges duplicate SKUs. Returns an error or the clean lines. */
export function cleanCartLines(raw: unknown): { error: string } | { lines: { sku: string; quantity: number }[] } {
  if (!Array.isArray(raw) || raw.length === 0) return { error: 'Your cart is empty.' };
  const bySku = new Map<string, number>();
  for (const l of raw) {
    const sku = cleanText((l as any)?.sku);
    if (!sku || sku.length > 64) return { error: 'Your cart contains an invalid item. Please refresh and try again.' };
    const qtyErr = intError((l as any)?.quantity, `Quantity for ${sku}`, 1, MAX_LINE_QTY);
    if (qtyErr) return { error: qtyErr };
    bySku.set(sku, (bySku.get(sku) || 0) + Number((l as any).quantity));
  }
  if (bySku.size > MAX_CART_LINES) return { error: `A single order can have at most ${MAX_CART_LINES} different items.` };
  for (const [sku, q] of bySku) if (q > MAX_LINE_QTY) return { error: `Quantity for ${sku} must be ${MAX_LINE_QTY} or less.` };
  return { lines: [...bySku].map(([sku, quantity]) => ({ sku, quantity })) };
}
