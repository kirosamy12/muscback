/**
 * Vercel Serverless Entry Point
 */
import 'dotenv/config'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createApp } from '../app'
import { prisma }    from '../config/database'
import { connectRedis } from '../config/redis'

let initialized = false
let app: any

async function getApp() {
  if (!app) {
    app = createApp()
  }
  if (!initialized) {
    initialized = true
    try {
      await connectRedis()
      await prisma.$connect()
      console.log('✅ Vercel: initialized')
    } catch (err) {
      console.error('⚠️ Vercel init error:', err)
    }
  }
  return app
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const expressApp = await getApp()
  return expressApp(req, res)
}
