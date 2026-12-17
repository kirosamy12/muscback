/**
 * Queue — Serverless-safe implementation
 * على Vercel: jobs بتشتغل inline مباشرة
 * محلياً: نفس الـ behavior (أبسط وأقل مشاكل)
 */

class SimpleQueue {
  private name: string
  private handler: ((job: any) => Promise<void>) | null = null

  constructor(name: string) {
    this.name = name
  }

  process(fn: (job: any) => Promise<void>) {
    this.handler = fn
  }

  async add(data: any, _opts?: any) {
    if (!this.handler) return { id: 0 }
    // شغّل async في الخلفية — ما ننتظرش
    setImmediate(() => {
      this.handler!({ data, id: Date.now() }).catch(err =>
        console.error(`[Queue:${this.name}] job failed:`, err?.message || err)
      )
    })
    return { id: Date.now() }
  }

  on(_event: string, _fn: any) {
    // no-op
  }
}

export const emailQueue  = new SimpleQueue('email')
export const smsQueue    = new SimpleQueue('sms')
export const exportQueue = new SimpleQueue('export')

// ── Processors ────────────────────────────────────────────────────────────────

emailQueue.process(async (job: any) => {
  const { type } = job.data
  if (!type) return
  try {
    const { processEmail } = await import('../utils/email')
    await processEmail(job.data)
  } catch (e) {
    console.error('email job error:', e)
  }
})

smsQueue.process(async (job: any) => {
  const { type, phone, otp } = job.data
  if (type === 'otp' && phone && otp) {
    try {
      const { sendOTPSMS } = await import('../utils/sms')
      await sendOTPSMS(phone, otp)
    } catch (e) {
      console.error('sms job error:', e)
    }
  }
})
