import { Router }      from 'express'
import { requireAdmin } from '../../middleware/adminAuth'
import { ok, noContent } from '../../utils/response'
import { prisma }       from '../../config/database'
import { cacheGet, cacheSet, CacheKeys, CACHE_TTL, cacheDel } from '../../utils/cache'

export const bannersRouter = Router()

// ── Store: get active banners ─────────────────────────────────────────────────

bannersRouter.get('/', async (req, res, next) => {
  try {
    const position = (req.query.position as string)?.toUpperCase()
    const cacheKey = CacheKeys.banners(position || 'all')
    const cached   = await cacheGet(cacheKey)
    if (cached) return ok(res, cached)

    const now  = new Date()
    const where: any = {
      status: 'active',
      OR: [{ startDate: null }, { startDate: { lte: now } }],
      AND: [{ OR: [{ endDate: null }, { endDate: { gte: now } }] }]
    }
    if (position) where.position = position

    const banners = await prisma.banner.findMany({ where, orderBy: { order: 'asc' } })
    await cacheSet(cacheKey, banners, CACHE_TTL.BANNERS)
    ok(res, banners)
  } catch (e) { next(e) }
})

// ── Admin: CRUD ────────────────────────────────────────────────────────────────

bannersRouter.post('/', requireAdmin('manage_banners'), async (req, res, next) => {
  try {
    const b = await prisma.banner.create({ data: req.body })
    await cacheDel('banners:*')
    res.status(201).json({ success: true, data: b })
  } catch (e) { next(e) }
})

bannersRouter.put('/:id', requireAdmin('manage_banners'), async (req, res, next) => {
  try {
    const b = await prisma.banner.update({ where: { id: req.params.id }, data: req.body })
    await cacheDel('banners:*')
    ok(res, b)
  } catch (e) { next(e) }
})

bannersRouter.delete('/:id', requireAdmin('manage_banners'), async (req, res, next) => {
  try {
    await prisma.banner.delete({ where: { id: req.params.id } })
    await cacheDel('banners:*')
    noContent(res)
  } catch (e) { next(e) }
})

bannersRouter.patch('/reorder', requireAdmin('manage_banners'), async (req, res, next) => {
  try {
    await Promise.all(req.body.items.map((item: any) =>
      prisma.banner.update({ where: { id: item.id }, data: { order: item.order } })
    ))
    await cacheDel('banners:*')
    ok(res, null, 'تم إعادة الترتيب')
  } catch (e) { next(e) }
})
