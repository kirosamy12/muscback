import { beforeAll, afterAll } from 'vitest'

// Set test env vars before importing anything
process.env.NODE_ENV              = 'test'
process.env.PORT                  = '3001'
process.env.DATABASE_URL          = process.env.TEST_DATABASE_URL || 'postgresql://musc:password@localhost:5432/musc_test?schema=public'
process.env.REDIS_URL             = 'redis://localhost:6379'
process.env.JWT_SECRET            = 'test-secret-must-be-at-least-32-characters-long'
process.env.JWT_REFRESH_SECRET    = 'test-refresh-secret-must-be-at-least-32-chars'
process.env.JWT_EXPIRES_IN        = '15m'
process.env.JWT_REFRESH_EXPIRES_IN = '30d'
process.env.ADMIN_JWT_EXPIRES_IN  = '24h'
process.env.ADMIN_JWT_REFRESH_EXPIRES_IN = '7d'
process.env.BCRYPT_SALT_ROUNDS    = '4'  // faster in tests
process.env.ALLOWED_ORIGINS       = 'http://localhost:5173'
process.env.S3_BUCKET             = 'test-bucket'
process.env.CDN_URL               = 'http://localhost:3001/uploads'

beforeAll(async () => {
  // Additional setup if needed
})

afterAll(async () => {
  // Cleanup
})
