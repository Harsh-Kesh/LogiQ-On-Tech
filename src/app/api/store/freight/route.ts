import { NextResponse } from 'next/server';
import { currentFreightExGst, FREIGHT_INQUIRY_EMAIL } from '@/lib/freight';

export const dynamic = 'force-dynamic';

// Public: what the checkout page shows. The Stripe session re-reads this server-side.
export async function GET() {
  const { amountExGst } = await currentFreightExGst();
  return NextResponse.json({ amountExGst, inquiryEmail: FREIGHT_INQUIRY_EMAIL });
}
