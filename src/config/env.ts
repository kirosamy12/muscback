import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV:    z.enum(['development', 'test', 'production']).default('development'),
  PORT:        z.coerce.number().default(3000),

  DATABASE_URL: z.string().url('DATABASE_URL must be a valid URL'),
  REDIS_URL:    z.string().url('REDIS_URL must be a valid URL'),

  JWT_SECRET:                  z.string().min(32, 'JWT_SECRET must be at least 32 chars'),
  JWT_EXPIRES_IN:              z.string().default('15m'),
  JWT_REFRESH_SECRET:          z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 chars'),
  JWT_REFRESH_EXPIRES_IN:      z.string().default('30d'),
  ADMIN_JWT_EXPIRES_IN:        z.string().default('24h'),
  ADMIN_JWT_REFRESH_EXPIRES_IN:z.string().default('7d'),

  // Cloudinary
  CLOUDINARY_CLOUD_NAME: z.string().default(''),
  CLOUDINARY_API_KEY:    z.string().default(''),
  CLOUDINARY_API_SECRET: z.string().default(''),
  CDN_URL:               z.string().default('https://res.cloudinary.com/'),

  // Resend Email
  RESEND_API_KEY:        z.string().default(''),
  EMAIL_FROM_NAME:       z.string().default('Musc Store'),
  EMAIL_FROM_ADDRESS:    z.string().default('onboarding@resend.dev'),

  // Green API (WhatsApp)
  GREEN_API_URL:      z.string().default(''),
  GREEN_API_INSTANCE: z.string().default(''),
  GREEN_API_TOKEN:    z.string().default(''),

  PAYMOB_API_KEY:        z.string().default(''),
  PAYMOB_INTEGRATION_ID: z.string().default(''),
  PAYMOB_IFRAME_ID:      z.string().default(''),
  PAYMOB_HMAC_SECRET:    z.string().default(''),

  BCRYPT_SALT_ROUNDS: z.coerce.number().default(12),
  ALLOWED_ORIGINS:    z.string().default('http://localhost:5173,http://localhost:5174'),
  ADMIN_FRONTEND_URL: z.string().default('http://localhost:5174'),
  STORE_FRONTEND_URL: z.string().default('http://localhost:5173'),
})

function loadEnv() {
  const result = envSchema.safeParse(process.env)
  if (!result.success) {
    console.error('❌ Invalid environment variables:')
    result.error.errors.forEach(e => console.error(`  ${e.path.join('.')}: ${e.message}`))
    process.exit(1)
  }
  return result.data
}

export const env = loadEnv()
export type Env  = typeof env
