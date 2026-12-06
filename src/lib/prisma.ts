import { Prisma, PrismaClient } from '@prisma/client';

const globalForPrisma = global as unknown as { prisma: PrismaClient };

// Connection errors worth retrying: can't reach server, connect timeout, server closed the connection.
// The Supabase dev/pre-production branches pause when idle and the first connection after a pause
// times out (P1001) while the branch wakes up; that failed the hourly crons and the odd page load.
const RETRYABLE = new Set(['P1001', 'P1002', 'P1017']);
const DELAYS_MS = [1000, 2000, 4000, 8000, 16000];

function errorCode(e: unknown): string | undefined {
  if (e instanceof Prisma.PrismaClientKnownRequestError) return e.code;
  // A failed first connect is an initialization error, sometimes without an errorCode.
  if (e instanceof Prisma.PrismaClientInitializationError) {
    return e.errorCode ?? (e.message.includes("Can't reach database server") ? 'P1001' : undefined);
  }
  return undefined;
}

function createClient(): PrismaClient {
  const client = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });
  // Top-level $allOperations wraps model queries and raw queries alike. The extension adds no
  // methods, so the extended client is typed as the plain PrismaClient the rest of the app uses.
  return client.$extends({
    query: {
      async $allOperations({ args, query }) {
        for (let attempt = 0; ; attempt++) {
          try {
            return await query(args);
          } catch (e) {
            const code = errorCode(e);
            if (!code || !RETRYABLE.has(code) || attempt >= DELAYS_MS.length) throw e;
            console.warn(`[prisma] ${code}, retry ${attempt + 1}/${DELAYS_MS.length} in ${DELAYS_MS[attempt]}ms`);
            await new Promise((r) => setTimeout(r, DELAYS_MS[attempt]));
          }
        }
      },
    },
  }) as unknown as PrismaClient;
}

export const prisma = globalForPrisma.prisma || createClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
