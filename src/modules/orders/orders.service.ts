import { prisma }          from '../../config/database'
import { calculateShipping } from '../../utils/shipping'
import { generateOrderNumber } from '../../utils/orderNumber'
import { validateCouponAmount } from '../coupons/coupons.service'
import { AppError }          from '../../utils/AppError'
import { emailQueue }        from '../../config/queue'
import { getPagination, formatPagination } from '../../utils/paginate'

// ── Create order ──────────────────────────────────────────────────────────────

export async function createOrder(customerId: string, input: {
  addressId:     string
  paymentMethod: string
  couponCode?:   string
  customerNote?: string
}) {
  return prisma.$transaction(async (tx) => {

    // 1. Fetch cart items
    const cartItems = await tx.cartItem.findMany({
      where: { customerId },
      include: {
        product: { include: { images: { where: { isMain: true }, take: 1 } } },
        variant: true,
      }
    })
    if (cartItems.length === 0) throw new AppError(400, 'EMPTY_CART', 'السلة فارغة')

    // 2. Validate stock
    for (const item of cartItems) {
      if (item.product.deletedAt) throw new AppError(409, 'PRODUCT_UNAVAILABLE', `"${item.product.nameAr}" غير متاح`)
      const stock = item.variant?.stock ?? item.product.stock
      if (item.product.trackStock && stock < item.qty) {
        throw new AppError(409, 'INSUFFICIENT_STOCK', `"${item.product.nameAr}" متاح ${stock} فقط`)
      }
    }

    // 3. Validate address
    const address = await tx.address.findFirst({ where: { id: input.addressId, customerId } })
    if (!address) throw new AppError(400, 'INVALID_ADDRESS', 'العنوان غير موجود')

    // 4. Coupon
    let discountAmt = 0
    let coupon: any = null
    const subtotal  = cartItems.reduce((s, item) => {
      const price = Number(item.variant?.priceOverride ?? item.product.price)
      return s + price * item.qty + (item.addonActive ? 300 : 0)
    }, 0)

    if (input.couponCode) {
      coupon = await tx.coupon.findUnique({ where: { code: input.couponCode.toUpperCase() } })
      if (coupon) {
        const v = await validateCouponAmount(input.couponCode, customerId, subtotal, cartItems.map(i => i.productId))
        if (!v.valid) throw new AppError(400, 'INVALID_COUPON', v.message || 'الكوبون غير صالح')
        discountAmt = v.discountAmt
      }
    }

    const shipping = calculateShipping(subtotal, address.gov)
    const total    = Math.max(0, subtotal - discountAmt + shipping)
    const orderNumber = await generateOrderNumber(tx as any)

    // 5. Create order
    const order = await tx.order.create({
      data: {
        orderNumber,
        customerId,
        addressId:       input.addressId,
        addressSnapshot: address as any,
        subtotal,
        discount:        discountAmt,
        shipping,
        total,
        status:          'PENDING',
        paymentMethod:   input.paymentMethod as any,
        paymentStatus:   'PENDING',
        couponId:        coupon?.id,
        couponCode:      coupon?.code,
        couponDiscount:  discountAmt || null,
        customerNote:    input.customerNote,
        shippingGov:     address.gov,
      }
    })

    // 6. Create items + decrement stock
    for (const item of cartItems) {
      const unitPrice = Number(item.variant?.priceOverride ?? item.product.price)
      const addonPrice = item.addonActive ? 300 : 0
      const lineTotal  = unitPrice * item.qty + addonPrice
      const prevStock  = item.variant?.stock ?? item.product.stock

      await tx.orderItem.create({
        data: {
          orderId:     order.id,
          productId:   item.productId,
          variantId:   item.variantId,
          productName: item.product.nameAr,
          productSku:  item.product.sku,
          image:       item.product.images[0]?.url || '',
          brandId:     item.product.brandId,
          brandName:   '',
          price:       unitPrice,
          qty:         item.qty,
          subtotal:    unitPrice * item.qty,
          total:       lineTotal,
        }
      })

      // Decrement stock
      if (item.variantId) {
        await tx.productVariantValue.update({ where: { id: item.variantId }, data: { stock: { decrement: item.qty } } })
      } else {
        await tx.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.qty }, soldCount: { increment: item.qty } } })
      }

      await tx.stockMovement.create({
        data: { productId: item.productId, type: 'SALE', qty: -item.qty, before: prevStock, after: prevStock - item.qty, orderId: order.id, byName: 'النظام' }
      })
    }

    // 7. Timeline
    await tx.orderTimeline.create({
      data: { orderId: order.id, status: 'PENDING', byName: 'العميل', isSystem: true }
    })

    // 8. Coupon usage
    if (coupon) {
      await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } })
      await tx.couponUsage.create({
        data: { couponId: coupon.id, customerId, orderId: order.id, discountAmt }
      })
    }

    // 9. Clear cart
    await tx.cartItem.deleteMany({ where: { customerId } })

    // 10. Send confirmation email (async)
    const customer = await tx.customer.findUnique({ where: { id: customerId }, select: { name: true, email: true, phone: true } })
    if (customer?.email) {
      emailQueue.add({
        type:         'order_confirmed',
        email:        customer.email,
        customerName: customer.name,
        orderNumber:  order.orderNumber,
        total:        order.total,
        paymentMethod: order.paymentMethod,
        items:        cartItems.map(i => ({ productName: i.product.nameAr, qty: i.qty, total: Number(i.variant?.priceOverride ?? i.product.price) * i.qty })),
      }).catch(() => {})
    }

    return { order: { id: order.id, orderNumber: order.orderNumber, total: Number(order.total), status: order.status, paymentMethod: order.paymentMethod } }
  }, { maxWait: 10000, timeout: 30000 })
}

// ── Customer: list orders ─────────────────────────────────────────────────────

export async function listCustomerOrders(customerId: string, query: any) {
  const { page, limit, skip } = getPagination(query)
  const where: any = { customerId }
  if (query.status) where.status = query.status

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { createdAt: 'desc' },
      include: { items: { take: 1, select: { productName: true, image: true } } },
    })
  ])

  return { orders: orders.map(o => ({ ...o, total: Number(o.total) })), pagination: formatPagination(total, page, limit) }
}

// ── Customer: get order ───────────────────────────────────────────────────────

export async function getCustomerOrder(customerId: string, orderId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, customerId },
    include: {
      items:    { orderBy: { id: 'asc' } },
      timeline: { orderBy: { createdAt: 'asc' } },
      address:  true,
    }
  })
  if (!order) throw new AppError(404, 'NOT_FOUND', 'الطلب غير موجود')
  return { ...order, total: Number(order.total), subtotal: Number(order.subtotal), discount: Number(order.discount), shipping: Number(order.shipping) }
}
