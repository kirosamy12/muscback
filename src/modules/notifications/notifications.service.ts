import { prisma } from '../../config/database'
import { getPagination, formatPagination } from '../../utils/paginate'

export type NotificationType =
  | 'new_order'
  | 'low_stock'
  | 'new_customer'
  | 'order_cancelled'
  | 'coupon_limit'
  | 'payment_failed'

const NOTIFICATION_TEMPLATES: Record<NotificationType, (meta: any) => { title: string; message: string; link?: string }> = {
  new_order: (m) => ({
    title:   'طلب جديد',
    message: `طلب #${m.orderNumber} بقيمة ${m.total} جنيه`,
    link:    `/admin/orders/${m.orderId}`,
  }),
  low_stock: (m) => ({
    title:   'مخزون منخفض',
    message: `${m.productName} — المخزون وصل إلى ${m.stock} قطعة`,
    link:    `/admin/inventory`,
  }),
  new_customer: (m) => ({
    title:   'عميل جديد',
    message: `${m.name} سجّل في المتجر`,
    link:    `/admin/customers/${m.customerId}`,
  }),
  order_cancelled: (m) => ({
    title:   'طلب ملغي',
    message: `طلب #${m.orderNumber} تم إلغاؤه`,
    link:    `/admin/orders/${m.orderId}`,
  }),
  coupon_limit: (m) => ({
    title:   'كوبون على وشك الانتهاء',
    message: `كوبون ${m.code} وصل لـ 95% من الحد الأقصى`,
    link:    `/admin/coupons`,
  }),
  payment_failed: (m) => ({
    title:   'فشل دفع',
    message: `طلب #${m.orderNumber} — فشل الدفع`,
    link:    `/admin/orders/${m.orderId}`,
  }),
}

export async function createNotification(type: NotificationType, metadata: any) {
  const tpl = NOTIFICATION_TEMPLATES[type]
  if (!tpl) return
  const { title, message, link } = tpl(metadata)
  return prisma.notification.create({
    data: { type, title, message, link, metadata },
  })
}

export async function listNotifications(query: any) {
  const { page, limit, skip } = getPagination({ ...query, limit: query.limit || 20 })
  const where: any = {}
  if (query.unread === 'true') where.isRead = false
  if (query.type) where.type = query.type

  const [total, items] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { createdAt: 'desc' },
    }),
  ])

  const unreadCount = await prisma.notification.count({ where: { isRead: false } })

  return {
    notifications: items,
    unreadCount,
    pagination: formatPagination(total, page, limit),
  }
}

export async function markRead(id: string) {
  return prisma.notification.update({ where: { id }, data: { isRead: true } })
}

export async function markAllRead() {
  return prisma.notification.updateMany({ where: { isRead: false }, data: { isRead: true } })
}

export async function deleteNotification(id: string) {
  return prisma.notification.delete({ where: { id } })
}

export async function getUnreadCount() {
  return prisma.notification.count({ where: { isRead: false } })
}
