import { createClient } from 'redis'
import { env } from './env'

const url = env.REDIS_URL

export const redis = createClient({
  url,
  socket: {
    tls:                url.startsWith('rediss://'),
    rejectUnauthorized: false,  // required for Upstash
    reconnectStrategy: (retries) => {
      if (retries > 5) return new Error('Max Redis retries reached')
      return Math.min(retries * 200, 2000)
    },
  },
})

redis.on('error',   (err) => console.error('Redis error:', err))
redis.on('connect', ()    => {
  if (env.NODE_ENV !== 'test') console.log('✅ Redis connected')
})

export async function connectRedis() {
  if (!redis.isOpen) await redis.connect()
}
