import 'dotenv/config'
import { createApp }   from './app'
import { prisma }       from './config/database'
import { connectRedis, redis } from './config/redis'
import { env }          from './config/env'

async function bootstrap() {
  // Connect Redis
  await connectRedis()
 
  // Test DB connection
  await prisma.$connect()
  if (env.NODE_ENV !== 'test') console.log('✅ Database connected')

  const app    = createApp()
  const server = app.listen(env.PORT, () => {
    console.log(`🚀 Server running on http://localhost:${env.PORT} [${env.NODE_ENV}]`)
  })

  // ── Graceful shutdown ────────────────────────────────────────────────────
  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received — shutting down gracefully...`)
    server.close(async () => {
      await prisma.$disconnect()
      await redis.quit()
      console.log('✅ Server shut down')
      process.exit(0)
    })
    // Force exit after 10s
    setTimeout(() => process.exit(1), 10_000)
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT',  () => shutdown('SIGINT'))
  process.on('uncaughtException',  (err) => { console.error('Uncaught exception:', err);  process.exit(1) })
  process.on('unhandledRejection', (err) => { console.error('Unhandled rejection:', err); process.exit(1) })
}

bootstrap().catch(err => {
  console.error('Failed to start server:', err)
  process.exit(1)
})
