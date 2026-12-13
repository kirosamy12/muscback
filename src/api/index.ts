/**
 * Vercel Serverless Entry Point
 * بدل app.listen() — بنصدّر الـ Express app مباشرة
 */
import 'dotenv/config'
import { createApp } from '../app'
import { prisma }    from '../config/database'
import { connectRedis } from '../config/redis'

let isInitialized = false

async function init() {
  if (isInitialized) return
  isInitialized = true

  try {
    await connectRedis()
    await prisma.$connect()
    console.log('✅ Vercel: DB + Redis connected')
  } catch (err) {
    console.error('⚠️ Vercel init warning:', err)
    // مش نوقف — ممكن يشتغل من غير Redis في worst case
  }
}

const app = createApp()

// تهيئة الـ connections عند أول request
app.use(async (_req, _res, next) => {
  await init()
  next()
})

// Vercel بيستخدم module.exports
module.exports = app
