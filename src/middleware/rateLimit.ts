import rateLimit    from 'express-rate-limit'
import { Request }  from 'express'

// Simple in-memory store (works without Redis connection at startup)
// In production, swap to RedisStore after Redis is connected

export const globalRateLimit = rateLimit({
  windowMs:        15 * 60 * 1000,  // 15 min
  max:             200,
  standardHeaders: true,
  legacyHeaders:   false,
  message:         { success: false, error: { code: 'RATE_LIMIT', message: 'تجاوزت الحد المسموح، حاول بعد قليل' } },
  skip:            (req) => req.path === '/health',
})

export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      10,
  message:  { success: false, error: { code: 'RATE_LIMIT', message: 'محاولات كثيرة، حاول بعد 15 دقيقة' } },
})

export const otpRateLimit = rateLimit({
  windowMs:     10 * 60 * 1000,
  max:          3,
  keyGenerator: (req: Request) => req.body?.phone || req.ip || 'unknown',
  message:      { success: false, error: { code: 'RATE_LIMIT', message: 'حاول بعد 10 دقائق' } },
})

export const uploadRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max:      20,
  message:  { success: false, error: { code: 'RATE_LIMIT', message: 'تجاوزت حد رفع الملفات' } },
})
