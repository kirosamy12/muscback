import { Request, Response, NextFunction } from 'express'
import { prisma }      from '../config/database'
import { verifyToken } from '../utils/jwt'

export const requireCustomer = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'يجب تسجيل الدخول' } })
    }

    const token   = authHeader.split(' ')[1]
    const payload = verifyToken(token)

    if (!payload || payload.type !== 'customer') {
      return res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'الجلسة غير صالحة' } })
    }

    const customer = await prisma.customer.findUnique({ where: { id: payload.sub } })
    if (!customer) {
      return res.status(401).json({ success: false, error: { code: 'NOT_FOUND', message: 'المستخدم غير موجود' } })
    }
    if (customer.status === 'blocked') {
      return res.status(403).json({ success: false, error: { code: 'BLOCKED', message: 'تم حظر حسابك' } })
    }

    req.customer = customer
    next()
  } catch (err) {
    next(err)
  }
}

export const optionalCustomer = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) return next()

  try {
    const payload = verifyToken(authHeader.split(' ')[1])
    if (payload?.type === 'customer') {
      const customer = await prisma.customer.findUnique({ where: { id: payload.sub } })
      if (customer && customer.status === 'active') req.customer = customer
    }
  } catch {}
  next()
}
