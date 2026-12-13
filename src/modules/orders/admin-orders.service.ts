import { prisma }         from '../../config/database'
import { getPagination, formatPagination } from '../../utils/paginate'
import { AppError }        from '../../utils/AppError'
import { emailQueue }      from '../../config/queue'

const ORDER_STATUS_FLOW = ['PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPED', 'DELIVERED']

// ── List orders ───────────────────────────────────────────────────────────────

export async function adminListOrders(filters: any) {
  const { page, limit, skip } = getPagination(filters)

  const where: any = {}
  if (filters.status)        where.status        = filters.status
  if (filters.paymentStatus) where.paymentStatus  = filters.paymentStatus
  if (filters.paymentMethod) where.paymentMethod  = filters.paymentMethod
  if (filters.gov)           where.shippingGov    = filters.gov
  if (filters.customerId)    where.customerId     = filters.customerId
  if (filters.search) {
    where.OR = [
      { orderNumber: { contains: filters.search, mode: 'insensitive' } },
      { customer:    { phone: { contains: filters.search } } },
    ]
  }
  if (filters.from || filters.to) {
    where.createdAt = {}
    if (filters.from) where.createdAt.gte = new Date(filters.from as string)
    if (filters.to)   where.createdAt.lte = new Date(filters.to as string)
  }

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: { select: { id: true, name: true, phone: true, email: true } },
        items:    { take: 1, select: { productName: true, image: true } },
      },
    })
  ])

  return {
    orders: orders.map(o => ({
      ...o,
      total:    Number(o.total),
      subtotal: Number(o.subtotal),
      discount: Number(o.discount),
      shipping: Number(o.shipping),
    })),
    pagination: formatPagination(total, page, limit),
  }
}

// ── Get single order ──────────────────────────────────────────────────────────

export async function adminGetOrder(id: string) {
  const order = await prisma.order.findUnique({
    where:   { id },
    include: {
      customer:    { select: { id: true, name: true, phone: true, email: true } },
      items:       { orderBy: { id: 'asc' }, include: { product: { select: { id: true, slug: true } } } },
      timeline:    { orderBy: { createdAt: 'asc' } },
      coupon:      { select: { code: true, type: true, value: true } },
    },
  })
  if (!order) throw new AppError(404, 'NOT_FOUND', 'الطلب غير موجود')
  return {
    ...order,
    total:    Number(order.total),
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    shipping: Number(order.shipping),
    items: order.items.map(i => ({ ...i, price: Number(i.price), subtotal: Number(i.subtotal), total: Number(i.total) })),
  }
}

// ── Update order status ───────────────────────────────────────────────────────

export async function updateOrderStatus(id: string, status: string, note: string | undefined, adminName: string) {
  const order = await prisma.order.findUnique({
    where:   { id },
    include: { customer: { select: { name: true, email: true } } },
  })
  if (!order) throw new AppError(404, 'NOT_FOUND', 'الطلب غير موجود')

  // Validate transition
  const currentIdx = ORDER_STATUS_FLOW.indexOf(order.status)
  const newIdx     = ORDER_STATUS_FLOW.indexOf(status)
  const isCancel   = status === 'CANCELLED'
  const isRefund   = status === 'REFUNDED'

  if (!isCancel && !isRefund && newIdx <= currentIdx) {
    throw new AppError(400, 'INVALID_TRANSITION', `لا يمكن الانتقال من ${order.status} إلى ${status}`)
  }

  const updated = await prisma.order.update({
    where: { id },
    data:  {
      status: status as any,
      ...(status === 'DELIVERED' && { deliveredAt: new Date() }),
      ...(status === 'SHIPPED'   && { shippedAt: new Date() }),
    }
  })

  await prisma.orderTimeline.create({
    data: { orderId: id, status: status as any, note, byName: adminName, isSystem: false }
  })

  // Restore stock on cancel
  if (isCancel || isRefund) {
    const items = await prisma.orderItem.findMany({ where: { orderId: id } })
    await Promise.all(items.map(item =>
      prisma.product.update({ where: { id: item.productId }, data: { stock: { increment: item.qty }, soldCount: { decrement: item.qty } } })
    ))
  }

  // Send email
  if (order.customer?.email) {
    emailQueue.add({
      type:        'order_status_update',
      email:       order.customer.email,
      customerName: order.customer.name,
      orderNumber: order.orderNumber,
      newStatus:   status,
      note,
    }).catch(() => {})
  }

  return updated
}

// ── Update payment status ─────────────────────────────────────────────────────

export async function updatePaymentStatus(id: string, paymentStatus: string, adminName: string) {
  const order = await prisma.order.findUnique({ where: { id } })
  if (!order) throw new AppError(404, 'NOT_FOUND', 'الطلب غير موجود')

  const updated = await prisma.order.update({
    where: { id },
    data:  { paymentStatus: paymentStatus as any }
  })

  await prisma.orderTimeline.create({
    data: { orderId: id, status: order.status, note: `تحديث حالة الدفع إلى ${paymentStatus}`, byName: adminName, isSystem: true }
  })

  return updated
}

// ── Add order note ────────────────────────────────────────────────────────────

export async function addOrderNote(id: string, note: string, adminName: string) {
  const order = await prisma.order.findUnique({ where: { id } })
  if (!order) throw new AppError(404, 'NOT_FOUND', 'الطلب غير موجود')

  return prisma.orderTimeline.create({
    data: { orderId: id, status: order.status, note, byName: adminName, isSystem: false }
  })
}

// ── Order summary stats ───────────────────────────────────────────────────────

export async function getOrderStats() {
  const [total, pending, today, revenue] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: 'PENDING' } }),
    prisma.order.count({ where: { createdAt: { gte: new Date(new Date().setHours(0,0,0,0)) } } }),
    prisma.order.aggregate({ _sum: { total: true }, where: { status: { notIn: ['CANCELLED','REFUNDED'] } } }),
  ])

  return {
    total,
    pending,
    today,
    revenue: Number(revenue._sum.total || 0),
  }
}

// ── Bulk update order status ──────────────────────────────────────────────────

export async function bulkUpdateOrders(ids: string[], status: string, adminName: string) {
  if (!ids.length) throw new AppError(400, 'VALIDATION', 'ids مطلوبة')

  const updated: string[] = []
  const errors:  { id: string; message: string }[] = []

  for (const id of ids) {
    try {
      await updateOrderStatus(id, status, undefined, adminName)
      updated.push(id)
    } catch (e: any) {
      errors.push({ id, message: e.message || 'خطأ' })
    }
  }

  return { updated: updated.length, errors }
}

// ── Export orders to Excel ────────────────────────────────────────────────────

const STATUS_LABELS: Record<string, string> = {
  PENDING:   'قيد الانتظار',
  CONFIRMED: 'مؤكد',
  PREPARING: 'جاري التحضير',
  SHIPPED:   'تم الشحن',
  DELIVERED: 'تم التوصيل',
  CANCELLED: 'ملغي',
  REFUNDED:  'مسترد',
}

const PAYMENT_LABELS: Record<string, string> = {
  CASH:       'كاش',
  CARD:       'بطاقة',
  WALLET:     'محفظة',
  INSTALMENT: 'تقسيط',
}

export async function exportOrdersExcel(filters: any): Promise<Buffer> {
  // Build same where as adminListOrders but no pagination
  const where: any = {}
  if (filters.status)        where.status        = filters.status
  if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus
  if (filters.paymentMethod) where.paymentMethod = filters.paymentMethod
  if (filters.gov)           where.shippingGov   = filters.gov
  if (filters.search) {
    where.OR = [
      { orderNumber: { contains: filters.search, mode: 'insensitive' } },
      { customer: { phone: { contains: filters.search } } },
    ]
  }
  if (filters.from || filters.to) {
    where.createdAt = {}
    if (filters.from) where.createdAt.gte = new Date(filters.from as string)
    if (filters.to)   where.createdAt.lte = new Date(filters.to as string)
  }

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take:    10000,
    include: {
      customer: { select: { name: true, phone: true } },
      items:    { select: { productName: true, qty: true } },
    },
  })

  const ExcelJS = await import('exceljs')
  const workbook  = new ExcelJS.default.Workbook()
  const worksheet = workbook.addWorksheet('الطلبات')
  worksheet.views = [{ rightToLeft: true }]

  worksheet.columns = [
    { header: 'رقم الطلب',    key: 'orderNumber', width: 14 },
    { header: 'التاريخ',      key: 'date',         width: 20 },
    { header: 'اسم العميل',  key: 'customer',     width: 22 },
    { header: 'الهاتف',      key: 'phone',        width: 15 },
    { header: 'المنتجات',    key: 'items',        width: 35 },
    { header: 'الإجمالي',    key: 'total',        width: 12 },
    { header: 'الخصم',       key: 'discount',     width: 10 },
    { header: 'الشحن',       key: 'shipping',     width: 10 },
    { header: 'طريقة الدفع', key: 'payment',      width: 14 },
    { header: 'الحالة',      key: 'status',       width: 16 },
    { header: 'المحافظة',    key: 'gov',          width: 14 },
  ]

  const headerRow = worksheet.getRow(1)
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1a1b1e' } }

  for (const o of orders) {
    worksheet.addRow({
      orderNumber: o.orderNumber,
      date:        new Date(o.createdAt).toLocaleString('ar-EG'),
      customer:    o.customer?.name || '',
      phone:       o.customer?.phone || '',
      items:       o.items.map((i: any) => `${i.productName} ×${i.qty}`).join('، '),
      total:       Number(o.total),
      discount:    Number(o.discount),
      shipping:    Number(o.shipping),
      payment:     PAYMENT_LABELS[o.paymentMethod] || o.paymentMethod,
      status:      STATUS_LABELS[o.status] || o.status,
      gov:         o.shippingGov || '-',
    })
  }

  worksheet.autoFilter = { from: 'A1', to: 'K1' }

  return workbook.xlsx.writeBuffer() as unknown as Buffer
}
