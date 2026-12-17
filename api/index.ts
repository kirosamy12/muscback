import 'dotenv/config'

// Prisma global singleton للـ serverless
import { PrismaClient } from '@prisma/client'
const g = globalThis as any
if (!g._prisma) g._prisma = new PrismaClient()

import { createApp } from '../src/app'

const app = createApp()

export default app
