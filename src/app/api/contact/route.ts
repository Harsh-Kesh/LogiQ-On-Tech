// Public website forms (Contact, quick contact, Request Demo, Request Quote).
// Each submission is emailed to the orders mailbox with Reply-To set to the
// customer, so it shows in the dashboard Orders Mailbox and a reply goes straight to them.

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendTransactionalEmail, renderEmailShell, emailInfoTable } from '@/lib/email';
import { senderMailbox } from '@/lib/msgraph';
import { escapeHtml, textToHtml } from '@/lib/mail-helpers';
import { auPhoneError, cleanText, emailError, personNameError, textError } from '@/lib/validation';

const FORM_LABELS = {
  contact: 'Contact enquiry',
  callback: 'Call-back request',
  demo: 'Demo request',
  quote: 'Quote request',
} as const;

const Body = z.object({
  form: z.enum(['contact', 'callback', 'demo', 'quote']),
  email: z.string(),
  name: z.string().optional(),
  fields: z.record(z.string().max(5000)).refine((f) => Object.keys(f).length <= 20, 'Too many fields').default({}),
  website: z.string().optional(), // honeypot — real people leave it empty
});
type FormKind = z.infer<typeof Body>['form'];

// Dropdown/checkbox values — keep in sync with ContactForm.tsx and RequestView.tsx.
const TOPICS = ['General enquiry', 'Barcode & RFID scanning', 'Wireless site survey', 'Electronic Shelf Labels / Digital Signage', 'Partnership enquiry'];
const CATEGORIES = ['Mobile Computers', 'Barcode Scanners', 'Label Printing', 'RFID Solutions', 'Wireless Infrastructure', 'Digital Display / ESL', 'Not sure yet'];
const TIMELINES = ['Within 1 month', '1–3 months', '3–6 months', 'Just exploring'];
const INDUSTRIES = ['Warehousing & 3PL', 'Retail', 'Manufacturing', 'Food & Beverage / Cold Chain', 'Healthcare', 'Transport & Distribution', 'Other'];
const INTERESTS = ['Mobile Computing', 'Barcode Scanning', 'RFID', 'Wireless Infrastructure', 'ESL / Digital Signage', 'Software / Stock-Taking'];

// The only `fields` each form may send, so nobody can stuff extra rows into the email.
const FORM_FIELDS: Record<FormKind, string[]> = {
  contact: ['company', 'phone', 'topic', 'message'],
  callback: [],
  demo: ['company', 'phone', 'industry', 'interests', 'message'],
  quote: ['company', 'phone', 'category', 'quantity', 'timeline', 'message'],
};

const oneOf = (value: string, allowed: string[], label: string) =>
  !value || allowed.includes(value) ? null : `Select a valid ${label}.`;

/** First validation error for a submission, or null. Mirrors the client-side checks. */
function firstError(form: FormKind, name: string, fields: Record<string, string>): string | null {
  if (Object.keys(fields).some((k) => !FORM_FIELDS[form].includes(k))) return 'Unexpected form field.';
  const f = (k: string) => fields[k] || '';
  return (
    (form === 'callback' ? (name ? 'Unexpected form field.' : null) : personNameError(name, 'Full name')) ||
    textError(f('company'), 'Company', { required: form === 'demo' || form === 'quote', max: 120 }) ||
    auPhoneError(f('phone')) ||
    oneOf(f('topic'), TOPICS, 'topic') ||
    oneOf(f('category'), CATEGORIES, 'category') ||
    oneOf(f('timeline'), TIMELINES, 'timeline') ||
    oneOf(f('industry'), INDUSTRIES, 'industry') ||
    (f('interests') && f('interests').split(', ').some((i) => !INTERESTS.includes(i)) ? 'Select valid areas of interest.' : null) ||
    textError(f('quantity'), 'Quantity', { required: false, max: 100 }) ||
    textError(f('message'), 'Message', { required: form === 'contact', min: form === 'contact' ? 10 : 1, max: 5000 })
  );
}

// ponytail: honeypot only, no rate limit; add one (e.g. per-IP in the DB) if spam shows up.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid form submission.' }, { status: 400 });
  }
  const { form, website } = parsed.data;
  if (website) return NextResponse.json({ success: true }); // bot: pretend it worked

  const email = parsed.data.email.trim();
  const name = cleanText(parsed.data.name);
  // Single-line fields are whitespace-collapsed; the message keeps its line breaks.
  const fields = Object.fromEntries(
    Object.entries(parsed.data.fields).map(([k, v]) => [k, k === 'message' ? v.trim() : cleanText(v)])
  );
  const error = emailError(email) || firstError(form, name, fields);
  if (error) return NextResponse.json({ error }, { status: 400 });

  const label = FORM_LABELS[form];
  const rows = [
    { label: 'Name', value: escapeHtml(name || '—') },
    { label: 'Email', value: escapeHtml(email), accent: true },
    ...Object.entries(fields)
      .filter(([key, value]) => value.trim() && key !== 'message')
      .map(([key, value]) => ({ label: escapeHtml(key), value: escapeHtml(value) })),
  ];
  const message = fields.message?.trim();

  const html = renderEmailShell({
    eyebrow: 'Website',
    heading: label,
    subheading: `From ${escapeHtml(name || email)}`,
    bodyHtml: `${emailInfoTable(rows)}${message ? `<p style="margin:16px 0 0;font-size:14px;line-height:1.6;color:#0f172a">${textToHtml(message)}</p>` : ''}
      <p style="margin:16px 0 0;font-size:12px;color:#64748b">Reply to this email to answer the customer directly.</p>`,
  });

  const result = await sendTransactionalEmail({
    to: senderMailbox() || 'info@logiqon.com.au',
    replyTo: email,
    subject: `${label}: ${name || email}`,
    html,
  });

  if (!result.success) {
    return NextResponse.json({ error: 'Sorry, we could not send your message. Please call 1300 717 433.' }, { status: 502 });
  }
  return NextResponse.json({ success: true });
}
