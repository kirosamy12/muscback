import 'dotenv/config'
import { createApp }   from '../src/app'
import { connectRedis } from '../src/config/redis'
import { prisma }       from '../src/config/database'

// تهيئة الـ connections مرة واحدة
let initialized = false
async function init() {
  if (initialized) return
  initialized = true
  await Promise.allSettled([
    connectRedis(),
    prisma.$connect(),
  ])
}

const app = createApp()

// Middleware يتأكد من الـ init قبل كل request
const handler = async (req: any, res: any) => {
  await init()
  return app(req, res)
}

export default handler
