import { prisma } from '../../config/database'
import { getPagination, formatPagination } from '../../utils/paginate'
import { Request } from 'express'

export async function createAuditLog(data: {
  adminUserId: string
  adminName:   string
  action:      string
  resource:    string
  resourceId?: string
  before?:     any
  after?:      any
  ip?:         string
  userAgent?:  string
}) {
  return prisma.auditLog.create({ data }).catch(() => {}) // never throw — audit is non-blocking
}

export function auditFromReq(req: Request, action: string, resource: string, resourceId?: string, before?: any, after?: any) {
  if (!req.admin) return Promise.resolve()
  return createAuditLog({
    adminUserId: req.admin.id,
    adminName:   req.admin.name,
    action,
    resource,
    resourceId,
    before,
    after,
    ip:        req.ip || req.socket?.remoteAddress,
    userAgent: req.headers['user-agent'],
  })
}

export async function listAuditLogs(filters: any) {
  const { page, limit, skip } = getPagination(filters)

  const where: any = {}
  if (filters.adminId)  where.adminUserId = filters.adminId
  if (filters.resource) where.resource    = filters.resource
  if (filters.action)   where.action      = { contains: filters.action, mode: 'insensitive' }
  if (filters.from || filters.to) {
    where.createdAt = {}
    if (filters.from) where.createdAt.gte = new Date(filters.from as string)
    if (filters.to)   where.createdAt.lte = new Date(filters.to as string)
  }

  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { createdAt: 'desc' },
      include: { adminUser: { select: { name: true, email: true, role: true } } },
    }),
  ])

  return { logs, pagination: formatPagination(total, page, limit) }
}
