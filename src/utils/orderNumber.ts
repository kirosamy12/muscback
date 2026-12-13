import { PrismaClient } from '@prisma/client'

export async function generateOrderNumber(tx: Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>): Promise<string> {
  const count = await tx.order.count()
  return `#${String(10001 + count).padStart(6, '0')}`
}
