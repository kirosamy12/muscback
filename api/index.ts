import 'dotenv/config'
import { createApp }   from '../src/app'
import { prisma }       from '../src/config/database'
import { connectRedis } from '../src/config/redis'

let ready = false

async function init() {
  if (ready) return
  ready = true
  try {
    await connectRedis()
    await prisma.$connect()
  } catch (e) {
    console.error('init error:', e)
    ready = false
  }
}

const app = createApp()

// warm up
init()

export default app
