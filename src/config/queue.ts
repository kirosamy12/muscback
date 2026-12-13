import Bull from 'bull'
import { env } from './env'

// Parse Redis URL for Bull (which uses ioredis internally)
function getBullRedisOpts() {
  const url   = env.REDIS_URL
  const isTLS = url.startsWith('rediss://')

  // Parse URL manually
  const parsed = new URL(url)

  return {
    host:     parsed.hostname,
    port:     Number(parsed.port) || 6379,
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
    username: parsed.username && parsed.username !== 'default' ? parsed.username : undefined,
    tls:      isTLS ? { rejectUnauthorized: false } : undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck:     false,
  }
}

const redisOpts = getBullRedisOpts()

export const emailQueue  = new Bull('email',  { redis: redisOpts })
export const smsQueue    = new Bull('sms',    { redis: redisOpts })
export const exportQueue = new Bull('export', { redis: redisOpts })

// Email processor
emailQueue.process(async (job) => {
  const { type } = job.data
  if (env.NODE_ENV === 'development') {
    console.log(`📧 [EMAIL QUEUE] type=${type}`)
    return
  }
  const { processEmail } = await import('../utils/email')
  await processEmail(job.data)
})

// SMS processor — بيبعت WhatsApp بـ Green API لو الـ credentials موجودة
smsQueue.process(async (job) => {
  const { type, phone, otp } = job.data
  const { sendOTPSMS } = await import('../utils/sms')
  if (type === 'otp') {
    await sendOTPSMS(phone, otp)
  }
})

emailQueue.on('failed', (job, err) => console.error(`Email job ${job.id} failed:`, err.message))
smsQueue.on('failed',   (job, err) => console.error(`SMS job ${job.id} failed:`,   err.message))
