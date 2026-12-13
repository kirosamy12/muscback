import { Request, Response, NextFunction } from 'express'
import { prisma }      from '../config/database'
import { verifyToken } from '../utils/jwt'

export const requireAdmin = (permission?: string) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'غير مصرح' } })
      }

      const token   = authHeader.split(' ')[1]
      const payload = verifyToken(token)

      if (!payload || payload.type !== 'admin') {
        return res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'الجلسة غير صالحة' } })
      }

      const admin = await prisma.adminUser.findUnique({ where: { id: payload.sub } })
      if (!admin) {
        return res.status(401).json({ success: false, error: { code: 'NOT_FOUND', message: 'المستخدم غير موجود' } })
      }
      if (admin.status !== 'active') {
        return res.status(403).json({ success: false, error: { code: 'DISABLED', message: 'الحساب معطل' } })
      }

      // Check specific permission — Super Admin bypasses all
      if (permission && admin.role !== 'SUPER_ADMIN' && !admin.permissions.includes(permission)) {
        return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'ليس لديك صلاحية لهذا الإجراء' } })
      }

      // Auto-inject brandId filter for BRAND role
      if (admin.role === 'BRAND' && admin.brandId) {
        req.query.brandId = admin.brandId
      }

      req.admin = admin
      next()
    } catch (err) {
      next(err)
    }
  }
