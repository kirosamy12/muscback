import { Router }          from 'express'
import { requireCustomer } from '../../middleware/auth'
import { ok, noContent }   from '../../utils/response'
import { prisma }          from '../../config/database'
import { AppError }        from '../../utils/AppError'

export const accountRouter = Router()

accountRouter.use(requireCustomer)

// ── Profile ───────────────────────────────────────────────────────────────────

accountRouter.get('/me', async (req, res, next) => {
  try {
    const c = await prisma.customer.findUnique({
      where:  { id: req.customer!.id },
      select: { id: true, name: true, phone: true, email: true, createdAt: true }
    })
    ok(res, c)
  } catch (e) { next(e) }
})

accountRouter.put('/me', async (req, res, next) => {
  try {
    const { name, email } = req.body
    if (email) {
      const taken = await prisma.customer.findFirst({ where: { email, NOT: { id: req.customer!.id } } })
      if (taken) throw new AppError(409, 'CONFLICT', 'الإيميل مستخدم من حساب آخر')
    }
    const updated = await prisma.customer.update({
      where: { id: req.customer!.id },
      data:  { name, email },
      select: { id: true, name: true, phone: true, email: true }
    })
    ok(res, updated)
  } catch (e) { next(e) }
})

// ── Addresses ─────────────────────────────────────────────────────────────────

accountRouter.get('/addresses', async (req, res, next) => {
  try {
    const list = await prisma.address.findMany({
      where:   { customerId: req.customer!.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    })
    ok(res, list)
  } catch (e) { next(e) }
})

accountRouter.post('/addresses', async (req, res, next) => {
  try {
    if (req.body.isDefault) {
      await prisma.address.updateMany({ where: { customerId: req.customer!.id }, data: { isDefault: false } })
    }
    const address = await prisma.address.create({
      data: { ...req.body, customerId: req.customer!.id }
    })
    res.status(201).json({ success: true, data: address })
  } catch (e) { next(e) }
})

accountRouter.put('/addresses/:id', async (req, res, next) => {
  try {
    const addr = await prisma.address.findFirst({ where: { id: req.params.id, customerId: req.customer!.id } })
    if (!addr) throw new AppError(404, 'NOT_FOUND', 'العنوان غير موجود')
    if (req.body.isDefault) {
      await prisma.address.updateMany({ where: { customerId: req.customer!.id }, data: { isDefault: false } })
    }
    const updated = await prisma.address.update({ where: { id: req.params.id }, data: req.body })
    ok(res, updated)
  } catch (e) { next(e) }
})

accountRouter.delete('/addresses/:id', async (req, res, next) => {
  try {
    const addr = await prisma.address.findFirst({ where: { id: req.params.id, customerId: req.customer!.id } })
    if (!addr) throw new AppError(404, 'NOT_FOUND', 'العنوان غير موجود')
    // Check no active orders
    const activeOrder = await prisma.order.findFirst({
      where: { addressId: req.params.id, status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPED'] } }
    })
    if (activeOrder) throw new AppError(409, 'CONFLICT', 'لا يمكن حذف العنوان لأنه مرتبط بطلب نشط')
    await prisma.address.delete({ where: { id: req.params.id } })
    noContent(res)
  } catch (e) { next(e) }
})

accountRouter.patch('/addresses/:id/set-default', async (req, res, next) => {
  try {
    const addr = await prisma.address.findFirst({ where: { id: req.params.id, customerId: req.customer!.id } })
    if (!addr) throw new AppError(404, 'NOT_FOUND', 'العنوان غير موجود')
    await prisma.address.updateMany({ where: { customerId: req.customer!.id }, data: { isDefault: false } })
    const updated = await prisma.address.update({ where: { id: req.params.id }, data: { isDefault: true } })
    ok(res, updated)
  } catch (e) { next(e) }
})

// ── Wishlist ──────────────────────────────────────────────────────────────────

accountRouter.get('/wishlist', async (req, res, next) => {
  try {
    const items = await prisma.wishlistItem.findMany({
      where:   { customerId: req.customer!.id },
      include: {
        product: {
          include: { images: { where: { isMain: true }, take: 1 }, category: { select: { nameAr: true } } }
        }
      },
      orderBy: { createdAt: 'desc' },
    })
    ok(res, items.map(i => ({
      id:        i.id,
      productId: i.productId,
      createdAt: i.createdAt,
      product:   {
        nameAr:    i.product.nameAr,
        slug:      i.product.slug,
        price:     Number(i.product.price),
        oldPrice:  i.product.oldPrice ? Number(i.product.oldPrice) : null,
        mainImage: i.product.images[0]?.url || null,
        stock:     i.product.stock,
        status:    i.product.status,
        category:  i.product.category?.nameAr,
      }
    })))
  } catch (e) { next(e) }
})

accountRouter.post('/wishlist/:productId', async (req, res, next) => {
  try {
    await prisma.wishlistItem.upsert({
      where:  { customerId_productId: { customerId: req.customer!.id, productId: req.params.productId } },
      update: {},
      create: { customerId: req.customer!.id, productId: req.params.productId },
    })
    ok(res, null, 'تمت الإضافة للمفضلة')
  } catch (e) { next(e) }
})

accountRouter.delete('/wishlist/:productId', async (req, res, next) => {
  try {
    await prisma.wishlistItem.deleteMany({
      where: { customerId: req.customer!.id, productId: req.params.productId }
    })
    noContent(res)
  } catch (e) { next(e) }
})

// ── Orders (alias) ────────────────────────────────────────────────────────────

import { listCustomerOrders, getCustomerOrder } from '../orders/orders.service'

accountRouter.get('/orders', async (req, res, next) => {
  try {
    const r = await listCustomerOrders(req.customer!.id, req.query)
    res.json({ success: true, data: r.orders, pagination: r.pagination })
  } catch (e) { next(e) }
})

accountRouter.get('/orders/:id', async (req, res, next) => {
  try { ok(res, await getCustomerOrder(req.customer!.id, req.params.id)) } catch (e) { next(e) }
})
