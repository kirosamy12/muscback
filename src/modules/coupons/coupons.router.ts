import { Router }          from 'express'
import { optionalCustomer } from '../../middleware/auth'
import { requireAdmin }     from '../../middleware/adminAuth'
import { ok, noContent }    from '../../utils/response'
import { prisma }           from '../../config/database'
import { validateCouponEndpoint } from './coupons.service'
import { getPagination, formatPagination } from '../../utils/paginate'

export const couponsRouter = Router()

// ── Store: validate coupon ────────────────────────────────────────────────────
couponsRouter.post('/validate', optionalCustomer, async (req, res, next) => {
  try {
    const { code, cartTotal, productIds } = req.body
    if (!code) return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'الكود مطلوب' } })
    ok(res, await validateCouponEndpoint(code, req.customer?.id, cartTotal || 0, productIds || []))
  } catch (e) { next(e) }
})

// ── Admin: list coupons ────────────────────────────────────────────────────────
couponsRouter.get('/', requireAdmin('manage_coupons'), async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query)
    const where: any = {}
    if (req.query.status) where.status = req.query.status
    if (req.query.search) where.code   = { contains: (req.query.search as string).toUpperCase() }

    const [total, coupons] = await Promise.all([
      prisma.coupon.count({ where }),
      prisma.coupon.findMany({
        where,
        skip,
        take:    limit,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { usages: true } } },
      })
    ])

    res.json({
      success: true,
      data: coupons.map(c => ({ ...c, usageCount: (c as any)._count.usages })),
      pagination: formatPagination(total, page, limit),
    })
  } catch (e) { next(e) }
})

// ── Admin: get coupon ─────────────────────────────────────────────────────────
couponsRouter.get('/:id', requireAdmin('manage_coupons'), async (req, res, next) => {
  try {
    const coupon = await prisma.coupon.findUnique({
      where:   { id: req.params.id },
      include: {
        usages: { orderBy: { usedAt: 'desc' }, take: 20, include: { customer: { select: { name: true, phone: true } } } },
        _count: { select: { usages: true } },
      },
    })
    if (!coupon) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'الكوبون غير موجود' } })
    ok(res, coupon)
  } catch (e) { next(e) }
})

// ── Admin: create coupon ──────────────────────────────────────────────────────
couponsRouter.post('/', requireAdmin('manage_coupons'), async (req, res, next) => {
  try {
    const data = req.body
    const existing = await prisma.coupon.findUnique({ where: { code: data.code.toUpperCase() } })
    if (existing) return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'الكوبون موجود مسبقاً' } })

    const coupon = await prisma.coupon.create({
      data: {
        code:              data.code.toUpperCase(),
        type:              data.type,
        value:             data.value,
        maxDiscount:       data.maxDiscount,
        minOrder:          data.minOrder || 0,
        startDate:         new Date(data.startDate),
        endDate:           new Date(data.endDate),
        usageLimit:        data.usageLimit || 0,
        usageLimitPerUser: data.usageLimitPerUser || 1,
        appliesTo:         data.appliesTo || 'ALL',
        status:            data.status || 'active',
      }
    })
    res.status(201).json({ success: true, data: coupon })
  } catch (e) { next(e) }
})

// ── Admin: update coupon ──────────────────────────────────────────────────────
couponsRouter.put('/:id', requireAdmin('manage_coupons'), async (req, res, next) => {
  try {
    const coupon = await prisma.coupon.update({
      where: { id: req.params.id },
      data:  {
        ...req.body,
        code:      req.body.code?.toUpperCase(),
        startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
        endDate:   req.body.endDate   ? new Date(req.body.endDate)   : undefined,
      },
    })
    ok(res, coupon)
  } catch (e) { next(e) }
})

// ── Admin: delete coupon ──────────────────────────────────────────────────────
couponsRouter.delete('/:id', requireAdmin('manage_coupons'), async (req, res, next) => {
  try {
    await prisma.coupon.delete({ where: { id: req.params.id } })
    noContent(res)
  } catch (e) { next(e) }
})

// ── Admin: toggle status ──────────────────────────────────────────────────────
couponsRouter.patch('/:id/status', requireAdmin('manage_coupons'), async (req, res, next) => {
  try {
    const { status } = req.body
    ok(res, await prisma.coupon.update({ where: { id: req.params.id }, data: { status } }))
  } catch (e) { next(e) }
})
