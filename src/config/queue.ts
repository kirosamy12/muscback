/**
 * Queue module — يشتغل بشكل مختلف على serverless vs traditional server
 * على Vercel serverless: بيشتغل inline بدون Bull
 * على server عادي: بيستخدم Bull + Redis
 */
import { env } from './env'

const IS_SERVERLESS = !!(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)

// ── Fake queue interface للـ serverless ───────────────────────────────────────
class InlineQueue {
  private name: string
  private processor: ((job: any) => Promise<void>) | null = null

  constructor(name: string) {
    this.name = name
  }

  process(fn: (job: any) => Promise<void>) {
    this.processor = fn
  }

  async add(data: any, _opts?: any) {
    if (this.processor) {
      // شغّل الـ job inline بدون queue
      this.processor({ data, id: Date.now() }).catch(err =>
        console.error(`[${this.name}] inline job failed:`, err.message)
      )
    }
    return { id: Date.now() }
  }

  on(_event: string, _fn: any) {}
}

// ── Bull queue للـ traditional server ────────────────────────────────────────
function createBullQueue(name: string) {
  const Bull = require('bull')
  const url   = env.REDIS_URL
  const isTLS = url.startsWith('rediss://')
  const parsed = new URL(url)

  return new Bull(name, {
    redis: {
      host:     parsed.hostname,
      port:     Number(parsed.port) || 6379,
      password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
      tls:      isTLS ? { rejectUnauthorized: false } : undefined,
      maxRetriesPerRequest: null,
      enableReadyCheck:     false,
    }
  })
}

// ── Export الـ queues حسب البيئة ──────────────────────────────────────────────
export const emailQueue  = IS_SERVERLESS ? new InlineQueue('email')  : createBullQueue('email')
export const smsQueue    = IS_SERVERLESS ? new InlineQueue('sms')    : createBullQueue('sms')
export const exportQueue = IS_SERVERLESS ? new InlineQueue('export') : createBullQueue('export')

// ── Processors ────────────────────────────────────────────────────────────────

emailQueue.process(async (job: any) => {
  const { type } = job.data
  if (env.NODE_ENV === 'development' && !IS_SERVERLESS) {
    console.log(`📧 [EMAIL QUEUE] type=${type}`)
    return
  }
  const { processEmail } = await import('../utils/email')
  await processEmail(job.data)
})

smsQueue.process(async (job: any) => {
  const { type, phone, otp } = job.data
  const { sendOTPSMS } = await import('../utils/sms')
  if (type === 'otp') await sendOTPSMS(phone, otp)
})

emailQueue.on('failed', (job: any, err: any) =>
  console.error(`Email job ${job?.id} failed:`, err?.message)
)
smsQueue.on('failed', (job: any, err: any) =>
  console.error(`SMS job ${job?.id} failed:`, err?.message)
)
