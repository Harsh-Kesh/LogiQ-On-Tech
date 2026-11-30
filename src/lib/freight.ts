import { prisma } from '@/lib/prisma';

// Flat freight on every online order, ex GST. The owner can change the amount, or waive it
// for the next paid order only (e.g. after a customer emails that freight is too much);
// the waiver switches itself back off once that order is paid.
export interface FreightSetting {
  amountExGst: number;
  waiveNextOrder: boolean;
}

const KEY = 'freight';
const DEFAULT: FreightSetting = { amountExGst: 25, waiveNextOrder: false };

export const FREIGHT_INQUIRY_EMAIL = process.env.MS_SENDER_MAILBOX || 'online.orders@logiqon.com.au';

export async function getFreightSetting(): Promise<FreightSetting> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  return { ...DEFAULT, ...((row?.value as Partial<FreightSetting> | undefined) ?? {}) };
}

export async function saveFreightSetting(patch: Partial<FreightSetting>): Promise<FreightSetting> {
  const value = { ...(await getFreightSetting()), ...patch };
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: { ...value } }, update: { value: { ...value } } });
  return value;
}

/** Freight (ex GST) to charge on an order created now. */
export async function currentFreightExGst(): Promise<{ amountExGst: number; waived: boolean }> {
  const s = await getFreightSetting();
  return s.waiveNextOrder ? { amountExGst: 0, waived: true } : { amountExGst: s.amountExGst, waived: false };
}
