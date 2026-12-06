import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { prisma } from './prisma';
import bcrypt from 'bcryptjs';
import { createHash, randomInt } from 'crypto';
import { UserRole } from '@prisma/client';

export async function isUserRegistered(email: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  return !!user;
}

export async function updateRuntimeUserPassword(email: string, newPasswordHash: string): Promise<void> {
  await prisma.user.update({ where: { email: email.toLowerCase().trim() }, data: { passwordHash: newPasswordHash } }).catch(() => {});
}

/**
 * One row per email. While a code is still valid, asking again re-sends the same code
 * with its remaining window, so repeated requests can't refill the guess budget.
 */
export async function generatePasswordResetOtp(email: string): Promise<string> {
  const emailClean = email.toLowerCase().trim();
  const existing = await prisma.passwordResetOtp.findUnique({ where: { email: emailClean } });
  if (existing && existing.expiresAt.getTime() > Date.now()) return existing.code;
  const code = randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await prisma.passwordResetOtp.upsert({
    where: { email: emailClean },
    update: { code, expiresAt },
    create: { email: emailClean, code, expiresAt },
  });
  return code;
}

export async function verifyPasswordResetOtp(email: string, inputCode: string): Promise<boolean> {
  const emailClean = email.toLowerCase().trim();
  const record = await prisma.passwordResetOtp.findUnique({ where: { email: emailClean } });
  if (!record) return false;
  if (Date.now() > record.expiresAt.getTime()) {
    await prisma.passwordResetOtp.delete({ where: { email: emailClean } }).catch(() => {});
    return false;
  }
  // Attempt limit without a schema column: every guess takes 3 minutes off the 15-minute
  // window, so a code allows at most 5 guesses. The charge is a compare-and-set on the
  // expiry we read, so concurrent guesses can't share one charge: losers aren't evaluated.
  const charged = await prisma.passwordResetOtp.updateMany({
    where: { email: emailClean, expiresAt: record.expiresAt },
    data: { expiresAt: new Date(record.expiresAt.getTime() - 3 * 60 * 1000) },
  });
  if (charged.count === 0) return false;
  if (record.code === inputCode.trim()) {
    await prisma.passwordResetOtp.delete({ where: { email: emailClean } }).catch(() => {});
    return true;
  }
  return false;
}

/**
 * Resolves a vendor by any of the id shapes callers historically pass around: a real
 * Vendor.id, a `vnd_`-prefixed User.id, a raw User.id, or an email — so existing routes
 * that grew up around the old JSON-store's fuzzy key matching keep working unchanged.
 */
async function findVendorByKey(userEmailOrId: string) {
  const key = (userEmailOrId || '').toLowerCase().trim();
  const rawId = key.replace(/^vnd_/, '');
  return prisma.vendor.findFirst({
    where: {
      OR: [
        { id: key },
        { id: rawId },
        { userId: key },
        { userId: rawId },
        { user: { email: key } },
      ],
    },
    include: { user: true },
  });
}

/** Finds the vendor for this key, or creates the underlying User+Vendor if this is a
 * brand-new self-registering vendor (key looks like an email with no existing account). */
async function findOrCreateVendorByKey(userEmailOrId: string, defaults?: { companyName?: string; abnAcn?: string; status?: string }) {
  const vendor = await findVendorByKey(userEmailOrId);
  if (vendor) return vendor;

  const key = (userEmailOrId || '').toLowerCase().trim();
  if (!key.includes('@')) return null;

  let user = await prisma.user.findUnique({ where: { email: key } });
  if (!user) {
    user = await prisma.user.create({ data: { email: key, fullName: 'Vendor Partner', role: 'VENDOR', passwordHash: '' } });
  }
  return prisma.vendor.create({
    data: {
      userId: user.id,
      companyName: defaults?.companyName || '',
      abnAcn: defaults?.abnAcn || `PENDING-${Date.now().toString().slice(-8)}`,
      status: (defaults?.status as any) || 'UNDER_REVIEW',
    },
    include: { user: true },
  });
}

export async function updateRuntimeVendorProfile(
  userEmailOrId: string,
  companyName?: string,
  abnAcn?: string,
  status?: string,
  rejectionReason?: string,
  businessRegisteredAddress?: string,
  businessLocation?: string
) {
  const vendor = await findOrCreateVendorByKey(userEmailOrId, { companyName, abnAcn, status });
  if (!vendor) return null;

  const data: any = {};
  if (companyName !== undefined && companyName !== '') data.companyName = companyName;
  if (abnAcn !== undefined && abnAcn !== '') data.abnAcn = abnAcn;
  if (businessRegisteredAddress !== undefined && businessRegisteredAddress !== '') data.businessRegisteredAddress = businessRegisteredAddress;
  if (businessLocation !== undefined && businessLocation !== '') data.businessLocation = businessLocation;
  if (status !== undefined) data.status = status;
  if (rejectionReason !== undefined) data.rejectionReason = rejectionReason;

  if (Object.keys(data).length === 0) return vendor;
  return prisma.vendor.update({ where: { id: vendor.id }, data, include: { user: true } });
}

export async function addRuntimeVendorDoc(userEmailOrId: string, doc: { docType: string; fileName: string; fileUrl: string; fileSize: number; status: string }) {
  const vendor = await findOrCreateVendorByKey(userEmailOrId);
  if (!vendor) return null;

  const existingDoc = await prisma.complianceDoc.findFirst({ where: { vendorId: vendor.id, docType: doc.docType } });
  const savedDoc = existingDoc
    ? await prisma.complianceDoc.update({
        where: { id: existingDoc.id },
        data: { fileName: doc.fileName, fileUrl: doc.fileUrl, fileSize: doc.fileSize, status: doc.status || 'PENDING', uploadedAt: new Date() },
      })
    : await prisma.complianceDoc.create({
        data: { vendorId: vendor.id, docType: doc.docType, fileName: doc.fileName, fileUrl: doc.fileUrl, fileSize: doc.fileSize, status: doc.status || 'PENDING' },
      });

  if (vendor.status === 'PENDING') {
    await prisma.vendor.update({ where: { id: vendor.id }, data: { status: 'UNDER_REVIEW' } });
  }
  return savedDoc;
}

if (process.env.NODE_ENV === 'production' && !process.env.NEXTAUTH_SECRET) {
  console.warn('CRITICAL: NEXTAUTH_SECRET is not set in production. This is insecure.');
}

const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
// bcrypt hash of a random throwaway string: only used to make unknown-email checks take as long.
const DUMMY_HASH = bcrypt.hashSync(randomInt(1e9, 2e9).toString(), 10);

/** Short fingerprint of the password hash. Changing the password changes it, which signs out other sessions. */
export function passwordVersion(passwordHash: string): string {
  return createHash('sha256').update(passwordHash).digest('base64url').slice(0, 16);
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: 'jwt',
  },
  pages: {
    signIn: '/auth/login',
    error: '/auth/login',
  },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email and password are required.');
        }
        const emailClean = credentials.email.toLowerCase().trim();

        // Attempt limit without a schema column: every attempt is written to the audit log
        // first, then counted. Writing before counting means a burst of parallel guesses
        // still gets at most LOGIN_MAX_ATTEMPTS evaluated. It applies to unknown emails too,
        // so the lockout message reveals nothing about which accounts exist.
        // Database errors must not reach the sign-in page as raw Prisma text.
        const unavailable = () => {
          throw new Error('Sign-in is unavailable right now. Try again in a minute.');
        };
        const attempt = await prisma.auditLog
          .create({ data: { action: 'USER_LOGIN_ATTEMPT', module: 'GOVERNANCE', targetId: emailClean } })
          .catch(unavailable);
        const settle = (action: string, extra: { userId?: string; role?: UserRole; reason?: string } = {}) =>
          prisma.auditLog
            .update({
              where: { id: attempt.id },
              data: {
                action,
                userId: extra.userId,
                role: extra.role,
                payloadJson: JSON.stringify({ email: emailClean, ...(extra.reason ? { reason: extra.reason } : {}) }),
              },
            })
            .catch(() => {});

        const recent = await prisma.auditLog
          .count({
            where: {
              targetId: emailClean,
              action: { in: ['USER_LOGIN_ATTEMPT', 'USER_LOGIN_FAILED'] },
              timestamp: { gte: new Date(Date.now() - LOGIN_WINDOW_MS) },
            },
          })
          .catch(unavailable);
        if (recent > LOGIN_MAX_ATTEMPTS) {
          await settle('USER_LOGIN_FAILED', { reason: 'Too many attempts' });
          throw new Error('Too many sign-in attempts. Wait 15 minutes, then try again.');
        }

        const user = await prisma.user.findUnique({ where: { email: emailClean } }).catch(unavailable);
        // Compare against a dummy hash for unknown emails so response time doesn't reveal them.
        const passwordOk = await bcrypt.compare(credentials.password, user?.passwordHash || DUMMY_HASH);

        // Only the owner has console access. Nothing about the account is revealed until the
        // password is right, so the sign-in form can't be used to probe for accounts.
        if (!user || !passwordOk || user.role !== 'PLATFORM_OWNER') {
          await settle('USER_LOGIN_FAILED', { userId: user?.id, role: user?.role });
          throw new Error('Invalid email or password.');
        }
        if (user.isSuspended) {
          await settle('USER_LOGIN_BLOCKED', { userId: user.id, role: user.role, reason: 'Account suspended' });
          throw new Error('This account is suspended.');
        }

        await settle('USER_LOGIN_SUCCESS', { userId: user.id, role: user.role });

        const isMfaActive = Boolean(user.mfaEnabled && user.mfaSecret);
        return {
          id: user.id,
          email: user.email,
          name: user.fullName,
          role: user.role,
          pwv: passwordVersion(user.passwordHash),
          mfaEnabled: isMfaActive,
          mfaVerified: true, // 2FA verification bypassed (b863549); the TOTP secret never leaves the server
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.pwv = (user as any).pwv;
        token.mfaEnabled = (user as any).mfaEnabled;
        token.mfaVerified = (user as any).mfaVerified;
        token.checkedAt = Date.now();
      }
      delete token.mfaSecret; // tokens issued before this change carried it
      // Role, suspension and MFA state come from the database, never from the client:
      // re-read on every session update and at most every 5 minutes otherwise, so a
      // suspended or demoted user loses access without waiting for the JWT to expire.
      const stale = Date.now() - ((token.checkedAt as number) || 0) > 5 * 60 * 1000;
      if (token.id && !user && (trigger === 'update' || stale)) {
        const dbUser = await prisma.user
          .findUnique({
            where: { id: token.id as string },
            select: { role: true, isSuspended: true, mfaEnabled: true, mfaSecret: true, fullName: true, email: true, passwordHash: true },
          })
          .catch(() => undefined); // DB unreachable: keep the current token, try again next time
        if (dbUser !== undefined) {
          // Suspended, deleted, or password changed since this session signed in: no role, so
          // middleware sends the user back to sign in.
          const passwordChanged = Boolean(dbUser && token.pwv && passwordVersion(dbUser.passwordHash) !== token.pwv);
          token.role = dbUser && !dbUser.isSuspended && !passwordChanged ? dbUser.role : null;
          if (dbUser) {
            token.name = dbUser.fullName;
            token.email = dbUser.email;
          }
          token.mfaEnabled = Boolean(dbUser?.mfaEnabled && dbUser?.mfaSecret);
          token.checkedAt = Date.now();
        }
      }
      if (trigger === 'update' && session?.mfaVerified !== undefined) token.mfaVerified = session.mfaVerified;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role as UserRole;
        (session.user as any).mfaEnabled = token.mfaEnabled as boolean;
        (session.user as any).mfaVerified = token.mfaVerified as boolean;
      }
      return session;
    },
  },
  // No fallback in production: without NEXTAUTH_SECRET next-auth refuses to run (fails closed).
  secret: process.env.NEXTAUTH_SECRET || (process.env.NODE_ENV === 'production' ? undefined : 'dev-only-insecure-secret'),
};
