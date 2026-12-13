import { prisma } from '../../config/database'

type Period = '7d' | '30d' | '90d' | '1y'

function getPeriodRange(period: Period) {
  const to   = new Date()
  const from = new Date()
  switch (period) {
    case '7d':  from.setDate(from.getDate() - 7);    break
    case '30d': from.setDate(from.getDate() - 30);   break
    case '90d': from.setDate(from.getDate() - 90);   break
    case '1y':  from.setFullYear(from.getFullYear() - 1); break
  }
  return { from, to }
}

// ── Dashboard overview ────────────────────────────────────────────────────────

export async function getDashboardOverview() {
  const now        = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const lastMonth  = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0)

  const [
    totalOrders,     todayOrders,     monthOrders,
    totalRevenue,    monthRevenue,    lastMonthRevenue,
    totalCustomers,  monthCustomers,
    totalProducts,   lowStockCount,
    pendingOrders,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.order.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.order.aggregate({ _sum: { total: true }, where: { status: { notIn: ['CANCELLED','REFUNDED'] } } }),
    prisma.order.aggregate({ _sum: { total: true }, where: { status: { notIn: ['CANCELLED','REFUNDED'] }, createdAt: { gte: monthStart } } }),
    prisma.order.aggregate({ _sum: { total: true }, where: { status: { notIn: ['CANCELLED','REFUNDED'] }, createdAt: { gte: lastMonth, lte: lastMonthEnd } } }),
    prisma.customer.count(),
    prisma.customer.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.product.count({ where: { deletedAt: null } }),
    prisma.product.count({ where: { deletedAt: null, trackStock: true, stock: { lte: 5 } } }),
    prisma.order.count({ where: { status: 'PENDING' } }),
  ])

  const monthRevAmt     = Number(monthRevenue._sum.total || 0)
  const lastMonthRevAmt = Number(lastMonthRevenue._sum.total || 0)
  const revGrowth       = lastMonthRevAmt > 0
    ? Math.round(((monthRevAmt - lastMonthRevAmt) / lastMonthRevAmt) * 100)
    : 100

  return {
    orders:    { total: totalOrders, today: todayOrders, thisMonth: monthOrders, pending: pendingOrders },
    revenue:   { total: Number(totalRevenue._sum.total || 0), thisMonth: monthRevAmt, growth: revGrowth },
    customers: { total: totalCustomers, newThisMonth: monthCustomers },
    products:  { total: totalProducts, lowStock: lowStockCount },
  }
}

// ── Revenue chart ─────────────────────────────────────────────────────────────

export async function getRevenueChart(period: Period = '30d') {
  const { from } = getPeriodRange(period)

  const orders = await prisma.order.findMany({
    where: {
      createdAt: { gte: from },
      status:    { notIn: ['CANCELLED', 'REFUNDED'] },
    },
    select: { createdAt: true, total: true },
    orderBy: { createdAt: 'asc' },
  })

  // Group by date
  const map = new Map<string, number>()
  for (const o of orders) {
    const key = o.createdAt.toISOString().slice(0, 10)
    map.set(key, (map.get(key) || 0) + Number(o.total))
  }

  // Fill all days in range
  const result: { date: string; revenue: number; orders: number }[] = []
  const orderCountMap = new Map<string, number>()
  for (const o of orders) {
    const key = o.createdAt.toISOString().slice(0, 10)
    orderCountMap.set(key, (orderCountMap.get(key) || 0) + 1)
  }

  const cursor = new Date(from)
  const now    = new Date()
  while (cursor <= now) {
    const key = cursor.toISOString().slice(0, 10)
    result.push({ date: key, revenue: map.get(key) || 0, orders: orderCountMap.get(key) || 0 })
    cursor.setDate(cursor.getDate() + 1)
  }

  return result
}

// ── Top products ──────────────────────────────────────────────────────────────

export async function getTopProducts(limit = 10) {
  const items = await prisma.orderItem.groupBy({
    by:      ['productId', 'productName'],
    _sum:    { qty: true, total: true },
    _count:  { id: true },
    orderBy: { _sum: { total: 'desc' } },
    take:    limit,
  })

  return items.map(i => ({
    productId:   i.productId,
    productName: i.productName,
    totalQty:    i._sum.qty || 0,
    totalRevenue: Number(i._sum.total || 0),
    orderCount:  i._count.id,
  }))
}

// ── Top categories ────────────────────────────────────────────────────────────

export async function getTopCategories(limit = 8) {
  const products = await prisma.product.findMany({
    where:   { deletedAt: null },
    select:  { categoryId: true, soldCount: true, category: { select: { nameAr: true } } },
  })

  const map = new Map<string, { name: string; count: number }>()
  for (const p of products) {
    if (!p.categoryId) continue
    const existing = map.get(p.categoryId) || { name: p.category?.nameAr || '', count: 0 }
    existing.count += p.soldCount
    map.set(p.categoryId, existing)
  }

  return Array.from(map.entries())
    .map(([id, v]) => ({ categoryId: id, name: v.name, soldCount: v.count }))
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, limit)
}

// ── Orders by status ──────────────────────────────────────────────────────────

export async function getOrdersByStatus() {
  const groups = await prisma.order.groupBy({
    by:      ['status'],
    _count:  { id: true },
  })
  return groups.map(g => ({ status: g.status, count: g._count.id }))
}

// ── Revenue by governorate ────────────────────────────────────────────────────

export async function getRevenueByGov() {
  const groups = await prisma.order.groupBy({
    by:    ['shippingGov'],
    _sum:  { total: true },
    _count: { id: true },
    where: { status: { notIn: ['CANCELLED','REFUNDED'] } },
    orderBy: { _sum: { total: 'desc' } },
    take:  10,
  })

  return groups.map(g => ({
    gov:      g.shippingGov || 'غير محدد',
    revenue:  Number(g._sum.total || 0),
    orders:   g._count.id,
  }))
}

// ── New customers over time ───────────────────────────────────────────────────

export async function getCustomerGrowth(period: Period = '30d') {
  const { from } = getPeriodRange(period)

  const customers = await prisma.customer.findMany({
    where:   { createdAt: { gte: from } },
    select:  { createdAt: true },
    orderBy: { createdAt: 'asc' },
  })

  const map = new Map<string, number>()
  for (const c of customers) {
    const key = c.createdAt.toISOString().slice(0, 10)
    map.set(key, (map.get(key) || 0) + 1)
  }

  const result: { date: string; count: number }[] = []
  const cursor = new Date(from)
  const now    = new Date()
  while (cursor <= now) {
    const key = cursor.toISOString().slice(0, 10)
    result.push({ date: key, count: map.get(key) || 0 })
    cursor.setDate(cursor.getDate() + 1)
  }

  return result
}

// ── Low stock products ────────────────────────────────────────────────────────

export async function getLowStockProducts(threshold = 10) {
  return prisma.product.findMany({
    where:   { deletedAt: null, trackStock: true, stock: { lte: threshold } },
    orderBy: { stock: 'asc' },
    take:    20,
    select: {
      id:             true,
      nameAr:         true,
      sku:            true,
      stock:          true,
      stockThreshold: true,
      status:         true,
      images:         { where: { isMain: true }, take: 1, select: { urlThumb: true } },
      brand:          { select: { name: true } },
    },
  })
}

// ── Payment distribution ──────────────────────────────────────────────────────

export async function getPaymentAnalytics() {
  const [methodGroups, refunds, totalRevenue] = await Promise.all([
    prisma.order.groupBy({
      by:    ['paymentMethod'],
      _sum:  { total: true },
      _count: { id: true },
      where: { status: { notIn: ['CANCELLED', 'REFUNDED'] } },
    }),
    prisma.order.aggregate({
      _sum:   { total: true },
      _count: { id: true },
      where:  { status: 'REFUNDED' },
    }),
    prisma.order.aggregate({
      _sum:  { total: true },
      where: { status: { notIn: ['CANCELLED', 'REFUNDED'] } },
    }),
  ])

  const total = Number(totalRevenue._sum.total || 0)

  return {
    methodBreakdown: methodGroups.map(g => ({
      method:      g.paymentMethod,
      ordersCount: g._count.id,
      totalAmount: Number(g._sum.total || 0),
      percentage:  total > 0 ? Math.round((Number(g._sum.total || 0) / total) * 100 * 10) / 10 : 0,
    })),
    refunds: {
      count:       refunds._count.id,
      totalAmount: Number(refunds._sum.total || 0),
    },
  }
}

// ── Sales analytics (detailed) ────────────────────────────────────────────────

export async function getSalesAnalytics(filters: any) {
  const period = (filters.period as Period) || '30d'
  const { from } = getPeriodRange(period)

  const where: any = {
    createdAt: { gte: from },
    status:    { notIn: ['CANCELLED', 'REFUNDED'] },
  }
  if (filters.brandId) {
    where.items = { some: { brandId: filters.brandId } }
  }

  const [orders, cancelledCount, totalOrders] = await Promise.all([
    prisma.order.findMany({
      where,
      select: { createdAt: true, total: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.order.count({ where: { createdAt: { gte: from }, status: 'CANCELLED' } }),
    prisma.order.count({ where: { createdAt: { gte: from } } }),
  ])

  // Build daily chart
  const revenueMap = new Map<string, number>()
  const countMap   = new Map<string, number>()
  for (const o of orders) {
    const key = o.createdAt.toISOString().slice(0, 10)
    revenueMap.set(key, (revenueMap.get(key) || 0) + Number(o.total))
    countMap.set(key,   (countMap.get(key)   || 0) + 1)
  }

  const chart: { date: string; sales: number; orders: number }[] = []
  const cursor = new Date(from)
  const now    = new Date()
  while (cursor <= now) {
    const key = cursor.toISOString().slice(0, 10)
    chart.push({ date: key, sales: revenueMap.get(key) || 0, orders: countMap.get(key) || 0 })
    cursor.setDate(cursor.getDate() + 1)
  }

  const totalSales   = orders.reduce((s, o) => s + Number(o.total), 0)
  const avgOrderValue = orders.length > 0 ? Math.round(totalSales / orders.length) : 0
  const cancelRate    = totalOrders > 0 ? Math.round((cancelledCount / totalOrders) * 100 * 10) / 10 : 0

  return {
    chart,
    totals: {
      sales:          Math.round(totalSales),
      orders:         orders.length,
      avgOrderValue,
      cancelRate,
    },
  }
}
