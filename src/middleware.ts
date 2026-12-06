import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

type UserRole = 'PLATFORM_OWNER' | 'VENDOR';

const OWNER_DASHBOARD_ROLES: string[] = ['PLATFORM_OWNER'];
const WAREHOUSE_DASHBOARD_ROLES: string[] = ['PLATFORM_OWNER', 'VENDOR'];

function getDefaultDashboardForRole(role: string): string {
  switch (role) {
    case 'PLATFORM_OWNER': return '/dashboard/owner';
    case 'VENDOR':
    default:
      return '/dashboard/vendor';
  }
}

export async function middleware(req: NextRequest) {
  // Must match authOptions.secret in src/lib/auth.ts. No fallback in production.
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET || (process.env.NODE_ENV === 'production' ? undefined : 'dev-only-insecure-secret'),
  });
  const pathname = req.nextUrl.pathname;

  // Protected Dashboard Routes
  if (pathname.startsWith('/dashboard')) {
    if (!token) {
      const url = new URL('/auth/login', req.url);
      // Relative: behind Railway's proxy req.url has the internal host (localhost:8080).
      url.searchParams.set('callbackUrl', pathname + req.nextUrl.search);
      return NextResponse.redirect(url);
    }

    // No role means the account was suspended or removed (see the jwt callback): sign in again.
    if (!token.role) {
      return NextResponse.redirect(new URL('/auth/login', req.url));
    }
    const role = token.role as UserRole;
    const hasMfaSecret = token.mfaEnabled === true;

    // 2FA enforcement disabled — hooks left in place for future re-enablement
    // if (role === 'PLATFORM_OWNER' && !hasMfaSecret && pathname !== '/dashboard/mfa-enrol') {
    //   return NextResponse.redirect(new URL('/dashboard/mfa-enrol', req.url));
    // }
    // if (hasMfaSecret && token.mfaEnabled === true && token.mfaVerified !== true) {
    //   return NextResponse.redirect(new URL('/auth/mfa-verify', req.url));
    // }

    // Route RBAC Enforcement
    if (pathname.startsWith('/dashboard/owner')) {
      // Allow VENDOR access to the facility-scoped Stock Control Desk
      if (pathname.startsWith('/dashboard/owner/inventory') && (role === 'VENDOR' || role === 'PLATFORM_OWNER')) {
        return NextResponse.next();
      }

      if (!OWNER_DASHBOARD_ROLES.includes(role)) {
        const fallbackUrl = new URL(getDefaultDashboardForRole(role), req.url);
        return NextResponse.redirect(fallbackUrl);
      }
    }

    if (pathname.startsWith('/dashboard/vendor') && role !== 'VENDOR' && role !== 'PLATFORM_OWNER') {
      const fallbackUrl = new URL(getDefaultDashboardForRole(role), req.url);
      return NextResponse.redirect(fallbackUrl);
    }

    if (pathname.startsWith('/dashboard/warehouse') && !WAREHOUSE_DASHBOARD_ROLES.includes(role)) {
      const fallbackUrl = new URL(getDefaultDashboardForRole(role), req.url);
      return NextResponse.redirect(fallbackUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*'],
};
