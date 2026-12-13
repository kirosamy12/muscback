import { PrismaClient } from '@prisma/client'
import { env } from './env'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const prisma = globalForPrisma.prisma || new PrismaClient({
  log: env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  datasources: {
    db: {
      url: env.DATABASE_URL,
    },
  },
})

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

// ملاحظة: تم إيقاف keep-alive ping — كان بيستهلك الـ pool مع اتصالات Neon المتقطعة.
// الاتصالات بتترجع تلقائياً، وpool_timeout/connection_limit مزيّدين في DATABASE_URL.
