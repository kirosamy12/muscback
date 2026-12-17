import { Request, Response, NextFunction } from 'express'
import { redis } from '../config/redis'
import { verifyToken } from '../utils/jwt'

export const maintenanceModeMiddleware = async (
  req: Request, res: Response, next: NextFunction
) => {
  // Always allow health check and admin routes
  if (req.path === '/health' || req.path.startsWith('/api/admin')) return next()

  // Allow if admin token (Super Admin can always access)
  const auth = req.headers.authorization
  if (auth?.startsWith('Bearer ')) {
    const payload = verifyToken(auth.split(' ')[1])
    if (payload?.type === 'admin') return next()
  }

  try {
    // لو Redis مش متوصل → ابدأ connection أول
    const { connectRedis } = await import('../config/redis')
    await connectRedis()

    const cached = await redis.get('settings:maintenance')
    if (!cached) return next()

    const { enabled, message, allowedIPs } = JSON.parse(cached)
    if (!enabled) return next()

    const clientIP = req.ip || req.socket.remoteAddress || ''
    if (allowedIPs?.some((ip: string) => clientIP.includes(ip))) return next()

    return res.status(503).json({
      success: false,
      error: {
        code:    'MAINTENANCE',
        message: message || 'الموقع تحت الصيانة، سنعود قريباً',
      }
    })
  } catch {
    next()
  }
}
