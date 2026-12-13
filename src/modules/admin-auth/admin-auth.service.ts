import { addMinutes } from 'date-fns'
import { prisma }          from '../../config/database'
import { env }             from '../../config/env'
import { comparePassword, hashPassword } from '../../utils/password'
import {
  signAdminToken, signRefreshToken, verifyRefreshToken, hashToken
} from '../../utils/jwt'
import { AppError } from '../../utils/AppError'

const MAX_LOGIN_ATTEMPTS = 5
const LOCK_MINUTES       = 15

export async function adminLogin(email: string, password: string) {
  const admin = await prisma.adminUser.findUnique({ where: { email: email.toLowerCase() } })
  if (!admin) throw new AppError(401, 'INVALID_CREDENTIALS', 'بيانات الدخول غير صحيحة')

  if (admin.status !== 'active') throw new AppError(403, 'DISABLED', 'الحساب معطل، تواصل مع المسؤول')

  if (admin.lockedUntil && admin.lockedUntil > new Date()) {
    const remaining = Math.ceil((admin.lockedUntil.getTime() - Date.now()) / 60000)
    throw new AppError(423, 'LOCKED', `الحساب مقفل حتى ${remaining} دقيقة`)
  }

  const isValid = await comparePassword(password, admin.passwordHash)

  if (!isValid) {
    const attempts   = admin.loginAttempts + 1
    const shouldLock = attempts >= MAX_LOGIN_ATTEMPTS
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        loginAttempts: attempts,
        lockedUntil:   shouldLock ? addMinutes(new Date(), LOCK_MINUTES) : null,
      },
    })
    if (shouldLock)
      throw new AppError(423, 'LOCKED', `تجاوزت المحاولات، الحساب مقفل لـ ${LOCK_MINUTES} دقيقة`)
    throw new AppError(401, 'INVALID_CREDENTIALS', 'بيانات الدخول غير صحيحة')
  }

  // Reset attempts + update lastLogin
  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { loginAttempts: 0, lockedUntil: null, lastLogin: new Date() },
  })

  // Issue tokens
  const tokenPayload = {
    sub:         admin.id,
    role:        admin.role,
    permissions: admin.permissions,
    brandId:     admin.brandId,
  }
  const token        = signAdminToken(tokenPayload)
  const refreshToken = signRefreshToken(admin.id, 'admin')

  await prisma.adminRefreshToken.create({
    data: {
      tokenHash:   hashToken(refreshToken),
      adminUserId: admin.id,
      expiresAt:   addMinutes(new Date(), 7 * 24 * 60),  // 7 days
    },
  })

  // Audit log
  await prisma.auditLog.create({
    data: {
      adminUserId: admin.id,
      adminName:   admin.name,
      action:      'LOGIN',
      resource:    'auth',
    }
  })

  return {
    token, refreshToken,
    user: {
      id:            admin.id,
      name:          admin.name,
      email:         admin.email,
      role:          admin.role,
      permissions:   admin.permissions,
      brandId:       admin.brandId,
      mustChangePass:admin.mustChangePass,
    },
  }
}

export async function refreshAdminToken(refreshToken: string) {
  const payload = verifyRefreshToken(refreshToken)
  if (!payload || payload.type !== 'admin')
    throw new AppError(401, 'INVALID_TOKEN', 'الجلسة غير صالحة')

  const stored = await prisma.adminRefreshToken.findUnique({
    where: { tokenHash: hashToken(refreshToken) }
  })
  if (!stored || stored.expiresAt < new Date())
    throw new AppError(401, 'TOKEN_EXPIRED', 'انتهت صلاحية الجلسة')

  await prisma.adminRefreshToken.delete({ where: { tokenHash: hashToken(refreshToken) } })

  const admin = await prisma.adminUser.findUnique({ where: { id: payload.sub } })
  if (!admin || admin.status !== 'active')
    throw new AppError(403, 'FORBIDDEN', 'الحساب غير نشط')

  const newToken   = signAdminToken({ sub: admin.id, role: admin.role, permissions: admin.permissions, brandId: admin.brandId })
  const newRefresh = signRefreshToken(admin.id, 'admin')

  await prisma.adminRefreshToken.create({
    data: { tokenHash: hashToken(newRefresh), adminUserId: admin.id, expiresAt: addMinutes(new Date(), 7 * 24 * 60) },
  })

  return { token: newToken, refreshToken: newRefresh }
}

export async function logoutAdmin(adminId: string, refreshToken: string) {
  try {
    await prisma.adminRefreshToken.deleteMany({ where: { tokenHash: hashToken(refreshToken) } })
    await prisma.auditLog.create({
      data: {
        adminUserId: adminId,
        adminName:   'admin',
        action:      'LOGOUT',
        resource:    'auth',
      }
    })
  } catch {}
}

export async function getAdminMe(adminId: string) {
  const admin = await prisma.adminUser.findUnique({
    where:  { id: adminId },
    select: { id: true, name: true, email: true, phone: true, role: true, permissions: true, brandId: true, lastLogin: true, mustChangePass: true },
  })
  if (!admin) throw new AppError(404, 'NOT_FOUND', 'المستخدم غير موجود')
  return admin
}

export async function changeAdminPassword(adminId: string, currentPassword: string, newPassword: string) {
  const admin = await prisma.adminUser.findUnique({ where: { id: adminId } })
  if (!admin) throw new AppError(404, 'NOT_FOUND', 'المستخدم غير موجود')

  const isValid = await comparePassword(currentPassword, admin.passwordHash)
  if (!isValid) throw new AppError(401, 'INVALID_PASSWORD', 'كلمة المرور الحالية غير صحيحة')

  const newHash = await hashPassword(newPassword)
  await prisma.adminUser.update({
    where: { id: adminId },
    data:  { passwordHash: newHash, mustChangePass: false },
  })

  // Invalidate all refresh tokens
  await prisma.adminRefreshToken.deleteMany({ where: { adminUserId: adminId } })

  await prisma.auditLog.create({
    data: { adminUserId: adminId, adminName: admin.name, action: 'CHANGE_PASSWORD', resource: 'auth' }
  })
}
