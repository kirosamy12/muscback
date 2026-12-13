import { Router }      from 'express'
import { requireAdmin } from '../../middleware/adminAuth'
import { ok }          from '../../utils/response'
import { prisma }      from '../../config/database'
import { cacheGet, cacheSet, CacheKeys, CACHE_TTL, CacheInvalidators } from '../../utils/cache'

export const settingsRouter = Router()

// ── Store: public settings ────────────────────────────────────────────────────

settingsRouter.get('/public', async (req, res, next) => {
  try {
    const cacheKey = CacheKeys.settingsPublic()
    const cached   = await cacheGet(cacheKey)
    if (cached) return ok(res, cached)

    const s = await prisma.settings.findUnique({ where: { id: 'singleton' } })
    if (!s) return ok(res, {})

    const data = s.data as any
    const pub  = {
      storeName:        data.general?.name,
      logo:             data.general?.logo,
      currency:         data.general?.currency || 'EGP',
      freeShippingMin:  data.shipping?.freeShippingMin || 2000,
      paymentMethods:   Object.entries(data.payment || {})
        .filter(([, v]) => v === true)
        .map(([k]) => k.toUpperCase()),
    }
    await cacheSet(cacheKey, pub, CACHE_TTL.SETTINGS_PUBLIC)
    ok(res, pub)
  } catch (e) { next(e) }
})

// ── Admin: get all settings ────────────────────────────────────────────────────

settingsRouter.get('/', requireAdmin('view_settings'), async (req, res, next) => {
  try {
    const s = await prisma.settings.findUnique({ where: { id: 'singleton' } })
    ok(res, s?.data || {})
  } catch (e) { next(e) }
})

// ── Admin: update section ──────────────────────────────────────────────────────

async function updateSection(section: string, body: any) {
  const current = await prisma.settings.findUnique({ where: { id: 'singleton' } })
  const data = (current?.data as any) || {}
  const updated = await prisma.settings.upsert({
    where:  { id: 'singleton' },
    update: { data: { ...data, [section]: { ...data[section], ...body } } },
    create: { id: 'singleton', data: { [section]: body } },
  })
  await CacheInvalidators.settings()
  return (updated.data as any)[section]
}

settingsRouter.put('/general',     requireAdmin('manage_settings'),     async (req, res, next) => { try { ok(res, await updateSection('general',     req.body)) } catch (e) { next(e) } })
settingsRouter.put('/shipping',    requireAdmin('manage_shipping'),     async (req, res, next) => { try { ok(res, await updateSection('shipping',    req.body)) } catch (e) { next(e) } })
settingsRouter.put('/payment',     requireAdmin('manage_payment'),      async (req, res, next) => { try { ok(res, await updateSection('payment',     req.body)) } catch (e) { next(e) } })
settingsRouter.put('/email',       requireAdmin('manage_settings'),     async (req, res, next) => { try { ok(res, await updateSection('email',       req.body)) } catch (e) { next(e) } })
settingsRouter.put('/seo',         requireAdmin('manage_settings'),     async (req, res, next) => { try { ok(res, await updateSection('seo',         req.body)) } catch (e) { next(e) } })
settingsRouter.put('/maintenance', requireAdmin('manage_maintenance'),  async (req, res, next) => {
  try {
    const result = await updateSection('maintenance', req.body)
    // Update Redis immediately for maintenance mode middleware
    const { redis } = await import('../../config/redis')
    if (req.body.enabled !== undefined) {
      await redis.setEx('settings:maintenance', 3600, JSON.stringify(result))
    }
    ok(res, result)
  } catch (e) { next(e) }
})

// ── Admin: test email ─────────────────────────────────────────────────────────

settingsRouter.post('/email/test', requireAdmin('manage_settings'), async (req, res, next) => {
  try {
    const { sendEmail } = await import('../../utils/email')
    await sendEmail({
      to:      req.body.to,
      subject: 'اختبار إيميل من Musc Store',
      html:    '<div dir="rtl"><h2>✅ إيميل الاختبار يعمل بنجاح!</h2><p>الإعدادات صحيحة.</p></div>',
    })
    ok(res, null, 'تم إرسال إيميل الاختبار')
  } catch (e) { next(e) }
})
