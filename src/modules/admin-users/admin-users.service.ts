import { prisma }         from '../../config/database'
import { hashPassword }   from '../../utils/password'
import { AppError }       from '../../utils/AppError'
import { getPagination, formatPagination } from '../../utils/paginate'

export async function listAdminUsers(filters: any) {
  const { page, limit, skip } = getPagination(filters)

  const where: any = {}
  if (filters.role)   where.role   = filters.role
  if (filters.status) where.status = filters.status
  if (filters.search) {
    where.OR = [
      { name:  { contains: filters.search, mode: 'insensitive' } },
      { email: { contains: filters.search, mode: 'insensitive' } },
    ]
  }

  const [total, users] = await Promise.all([
    prisma.adminUser.count({ where }),
    prisma.adminUser.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id:          true,
        name:        true,
        email:       true,
        role:        true,
        status:      true,
        permissions: true,
        brandId:     true,
        createdAt:   true,
        lastLogin:   true,
      },
    })
  ])

  return { users, pagination: formatPagination(total, page, limit) }
}

export async function getAdminUser(id: string) {
  const user = await prisma.adminUser.findUnique({
    where:  { id },
    select: {
      id:          true,
      name:        true,
      email:       true,
      role:        true,
      status:      true,
      permissions: true,
      brandId:     true,
      createdAt:   true,
      lastLogin:   true,
      brand:       { select: { id: true, name: true } },
    },
  })
  if (!user) throw new AppError(404, 'NOT_FOUND', 'المستخدم غير موجود')
  return user
}

export async function createAdminUser(data: any) {
  const existing = await prisma.adminUser.findUnique({ where: { email: data.email } })
  if (existing) throw new AppError(409, 'CONFLICT', 'البريد الإلكتروني مسجل مسبقاً')

  const passwordHash = await hashPassword(data.password)

  return prisma.adminUser.create({
    data: {
      name:        data.name,
      email:       data.email.toLowerCase(),
      passwordHash,
      role:        data.role || 'ADMIN',
      status:      data.status || 'active',
      permissions: data.permissions || [],
      brandId:     data.brandId || null,
    },
    select: { id: true, name: true, email: true, role: true, status: true, permissions: true, brandId: true, createdAt: true }
  })
}

export async function updateAdminUser(id: string, data: any, requesterId: string) {
  const user = await prisma.adminUser.findUnique({ where: { id } })
  if (!user) throw new AppError(404, 'NOT_FOUND', 'المستخدم غير موجود')

  // Can't demote yourself
  if (id === requesterId && data.role && data.role !== user.role) {
    throw new AppError(403, 'FORBIDDEN', 'لا يمكنك تغيير دورك بنفسك')
  }

  const updateData: any = {
    name:        data.name,
    role:        data.role,
    status:      data.status,
    permissions: data.permissions,
    brandId:     data.brandId,
  }

  if (data.password) {
    updateData.passwordHash = await hashPassword(data.password)
  }

  // Remove undefined keys
  Object.keys(updateData).forEach(k => updateData[k] === undefined && delete updateData[k])

  return prisma.adminUser.update({
    where: { id },
    data:  updateData,
    select: { id: true, name: true, email: true, role: true, status: true, permissions: true, brandId: true }
  })
}

export async function deleteAdminUser(id: string, requesterId: string) {
  if (id === requesterId) throw new AppError(400, 'FORBIDDEN', 'لا يمكنك حذف نفسك')
  const user = await prisma.adminUser.findUnique({ where: { id } })
  if (!user) throw new AppError(404, 'NOT_FOUND', 'المستخدم غير موجود')
  if (user.role === 'SUPER_ADMIN') throw new AppError(403, 'FORBIDDEN', 'لا يمكن حذف Super Admin')
  await prisma.adminUser.delete({ where: { id } })
}

export async function resetAdminPassword(id: string, requesterId: string): Promise<{ tempPassword: string }> {
  const user = await prisma.adminUser.findUnique({ where: { id } })
  if (!user) throw new AppError(404, 'NOT_FOUND', 'المستخدم غير موجود')
  if (user.role === 'SUPER_ADMIN' && id !== requesterId) {
    throw new AppError(403, 'FORBIDDEN', 'لا يمكن إعادة تعيين كلمة مرور Super Admin')
  }

  // Generate temp password: 4 uppercase + 4 digits
  const chars   = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const digits  = '23456789'
  const tempPassword = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('') +
                       Array.from({ length: 4 }, () => digits[Math.floor(Math.random() * digits.length)]).join('')

  const passwordHash = await hashPassword(tempPassword)

  await prisma.$transaction([
    prisma.adminUser.update({ where: { id }, data: { passwordHash, mustChangePass: true } }),
    prisma.adminRefreshToken.deleteMany({ where: { adminUserId: id } }),
  ])

  return { tempPassword }
}
