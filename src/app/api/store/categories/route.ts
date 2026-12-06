export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getPublishedCategories } from '@/lib/store-catalog';

// Public, unauthenticated — powers the storefront category cards. Never touched by
// the /dashboard auth middleware (matcher only covers /dashboard/:path*).
export async function GET() {
  try {
    const categories = await getPublishedCategories();
    return NextResponse.json({ categories });
  } catch (e: any) {
    console.error('[store/categories]', e?.message);
    return NextResponse.json({ error: 'Categories are temporarily unavailable.' }, { status: 503 });
  }
}
