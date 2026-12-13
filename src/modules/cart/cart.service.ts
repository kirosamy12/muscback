import { prisma }          from '../../config/database'
import { calculateShipping } from '../../utils/shipping'
import { AppError }         from '../../utils/AppError'

// ── Get cart with summary ─────────────────────────────────────────────────────

export async function getCart(customerId: string) {
  const items = await prisma.cartItem.findMany({
    where: { customerId },
    include: {
      product: {
        include: { images: { where: { isMain: true }, take: 1, select: { url: true, urlThumb: true } } }
      },
      variant: true,
    },
    orderBy: { createdAt: 'asc' },
  })

  const enriched = items.map(item => {
    const unitPrice   = Number(item.variant?.priceOverride ?? item.product.price)
    const addonPrice  = item.addonActive ? 300 : 0
    const lineTotal   = unitPrice * item.qty + addonPrice
    const availStock  = item.variant?.stock ?? item.product.stock
    const isAvailable = !item.product.trackStock || availStock >= item.qty

    return {
      id:          item.id,
      productId:   item.productId,
      variantId:   item.variantId,
      qty:         item.qty,
      addonActive: item.addonActive,
      unitPrice,
      lineTotal,
      isAvailable,
      stockWarning: !isAvailable
        ? availStock === 0 ? 'نفذ من المخزون' : `متاح ${availStock} فقط`
        : undefined,
      product: {
        nameAr:       item.product.nameAr,
        slug:         item.product.slug,
        mainImage:    item.product.images[0]?.url || null,
        price:        Number(item.product.price),
        stock:        item.product.stock,
        trackStock:   item.product.trackStock,
        freeShipping: item.product.freeShipping,
        sku:          item.product.sku,
      },
      variant: item.variant ? { label: item.variant.label, hex: item.variant.hex } : null,
    }
  })

  const subtotal = enriched.reduce((s, i) => s + i.lineTotal, 0)
  const shipping = calculateShipping(subtotal)
  const total    = subtotal + shipping

  return {
    items:   enriched,
    summary: { subtotal, shipping, total, itemCount: enriched.reduce((s, i) => s + i.qty, 0), hasStockIssues: enriched.some(i => !i.isAvailable) },
  }
}

// ── Add item ──────────────────────────────────────────────────────────────────

export async function addItem(customerId: string, data: { productId: string; variantId?: string | null; qty: number; addonActive?: boolean }) {
  const product = await prisma.product.findFirst({
    where: { id: data.productId, status: 'ACTIVE', deletedAt: null }
  })
  if (!product) throw new AppError(404, 'NOT_FOUND', 'المنتج غير موجود')

  if (data.variantId) {
    const variant = await prisma.productVariantValue.findUnique({ where: { id: data.variantId } })
    if (!variant) throw new AppError(400, 'INVALID_VARIANT', 'خيار المنتج غير صحيح')
    const stock = variant.stock ?? product.stock
    if (product.trackStock && stock < data.qty)
      throw new AppError(409, 'INSUFFICIENT_STOCK', `متاح ${stock} فقط`)
  } else if (product.trackStock && product.stock < data.qty) {
    throw new AppError(409, 'INSUFFICIENT_STOCK', `متاح ${product.stock} فقط`)
  }

  const existing = await prisma.cartItem.findFirst({
    where: { customerId, productId: data.productId, variantId: data.variantId ?? null }
  })

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data:  { qty: existing.qty + data.qty, addonActive: data.addonActive ?? existing.addonActive },
    })
  } else {
    await prisma.cartItem.create({
      data: { customerId, productId: data.productId, variantId: data.variantId ?? null, qty: data.qty, addonActive: data.addonActive ?? false },
    })
  }

  return getCart(customerId)
}

// ── Update item ───────────────────────────────────────────────────────────────

export async function updateItem(customerId: string, itemId: string, data: { qty?: number; addonActive?: boolean }) {
  const item = await prisma.cartItem.findFirst({ where: { id: itemId, customerId } })
  if (!item) throw new AppError(404, 'NOT_FOUND', 'العنصر غير موجود')

  if (data.qty !== undefined && data.qty <= 0) {
    await prisma.cartItem.delete({ where: { id: itemId } })
  } else {
    await prisma.cartItem.update({ where: { id: itemId }, data })
  }

  return getCart(customerId)
}

// ── Remove item ───────────────────────────────────────────────────────────────

export async function removeItem(customerId: string, itemId: string) {
  const item = await prisma.cartItem.findFirst({ where: { id: itemId, customerId } })
  if (!item) throw new AppError(404, 'NOT_FOUND', 'العنصر غير موجود')
  await prisma.cartItem.delete({ where: { id: itemId } })
  return getCart(customerId)
}

// ── Clear cart ────────────────────────────────────────────────────────────────

export async function clearCart(customerId: string) {
  await prisma.cartItem.deleteMany({ where: { customerId } })
}

// ── Validate cart (pre-checkout) ──────────────────────────────────────────────

export async function validateCart(customerId: string, couponCode?: string) {
  const cart = await getCart(customerId)

  let discount = 0
  let couponData = undefined

  if (couponCode && cart.summary.subtotal > 0) {
    try {
      const { validateCouponAmount } = await import('../coupons/coupons.service')
      const result = await validateCouponAmount(couponCode, customerId, cart.summary.subtotal, cart.items.map(i => i.productId))
      if (result.valid) {
        discount   = result.discountAmt
        couponData = { code: couponCode, type: result.type, discountAmt: discount }
      }
    } catch {}
  }

  const total = Math.max(0, cart.summary.subtotal + cart.summary.shipping - discount)

  return {
    ...cart,
    summary: { ...cart.summary, discount, total, coupon: couponData },
  }
}
