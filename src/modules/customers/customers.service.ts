import { prisma }  from '../../config/database'
import { AppError }  from '../../utils/AppError'
import { getPagination, formatPagination } from '../../utils/paginate'

export async function listCustomers(filters: any) {
  const { page, limit, skip } = getPagination(filters)

  const where: any = {}
  if (filters.status) where.status = filters.status
  if (filters.search) {
    where.OR = [
      { name:  { contains: filters.search, mode: 'insensitive' } },
      { phone: { contains: filters.search } },
      { email: { contains: filters.search, mode: 'insensitive' } },
    ]
  }
  if (filters.from || filters.to) {
    where.createdAt = {}
    if (filters.from) where.createdAt.gte = new Date(filters.from as string)
    if (filters.to)   where.createdAt.lte = new Date(filters.to as string)
  }

  const [total, customers] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { [filters.sort || 'createdAt']: filters.dir || 'desc' },
      select: {
        id:        true,
        name:      true,
        phone:     true,
        email:     true,
        status:    true,
        createdAt: true,
        _count:    { select: { orders: true } },
      },
    })
  ])

  return {
    customers: customers.map(c => ({ ...c, orderCount: (c as any)._count.orders })),
    pagination: formatPagination(total, page, limit),
  }
}

export async function getCustomer(id: string) {
  const customer = await prisma.customer.findUnique({
    where:  { id },
    select: {
      id:        true,
      name:      true,
      phone:     true,
      email:     true,
      status:    true,
      createdAt: true,
      updatedAt: true,
      addresses: { orderBy: { isDefault: 'desc' } },
      orders: {
        orderBy: { createdAt: 'desc' },
        take:    10,
        select: {
          id:          true,
          orderNumber: true,
          total:       true,
          status:      true,
          createdAt:   true,
        },
      },
      _count: { select: { orders: true, wishlist: true } },
    },
  })

  if (!customer) throw new AppError(404, 'NOT_FOUND', 'العميل غير موجود')

  const totalSpent = await prisma.order.aggregate({
    where:  { customerId: id, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
    _sum:   { total: true },
  })

  return {
    ...customer,
    orderCount:  (customer as any)._count.orders,
    wishlistCount: (customer as any)._count.wishlist,
    totalSpent:  Number(totalSpent._sum.total || 0),
    orders: customer.orders.map(o => ({ ...o, total: Number(o.total) })),
  }
}

export async function updateCustomerStatus(id: string, status: string) {
  const customer = await prisma.customer.findUnique({ where: { id } })
  if (!customer) throw new AppError(404, 'NOT_FOUND', 'العميل غير موجود')

  return prisma.customer.update({ where: { id }, data: { status } })
}

export async function getCustomerOrders(id: string, query: any) {
  const { page, limit, skip } = getPagination(query)

  const [total, orders] = await Promise.all([
    prisma.order.count({ where: { customerId: id } }),
    prisma.order.findMany({
      where:   { customerId: id },
      skip,
      take:    limit,
      orderBy: { createdAt: 'desc' },
      include: { items: { take: 2, select: { productName: true, image: true, qty: true } } },
    })
  ])

  return {
    orders: orders.map(o => ({ ...o, total: Number(o.total) })),
    pagination: formatPagination(total, page, limit),
  }
}

export async function getCustomerStats() {
  const now     = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

  const [total, active, newThisMonth] = await Promise.all([
    prisma.customer.count(),
    prisma.customer.count({ where: { status: 'active' } }),
    prisma.customer.count({ where: { createdAt: { gte: monthStart } } }),
  ])

  return { total, active, newThisMonth }
}

// ── Export customers to Excel ─────────────────────────────────────────────────

export async function exportCustomersExcel(filters: any): Promise<Buffer> {
  const where: any = {}
  if (filters.status) where.status = filters.status
  if (filters.search) {
    where.OR = [
      { name:  { contains: filters.search, mode: 'insensitive' } },
      { phone: { contains: filters.search } },
      { email: { contains: filters.search, mode: 'insensitive' } },
    ]
  }

  const customers = await prisma.customer.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take:    10000,
    select: {
      id:        true,
      name:      true,
      phone:     true,
      email:     true,
      status:    true,
      createdAt: true,
      _count:    { select: { orders: true } },
    },
  })

  const ExcelJS = await import('exceljs')
  const workbook  = new ExcelJS.default.Workbook()
  const worksheet = workbook.addWorksheet('العملاء')
  worksheet.views = [{ rightToLeft: true }]

  worksheet.columns = [
    { header: 'الاسم',           key: 'name',      width: 25 },
    { header: 'الهاتف',          key: 'phone',     width: 15 },
    { header: 'البريد الإلكتروني', key: 'email',  width: 30 },
    { header: 'الحالة',           key: 'status',   width: 12 },
    { header: 'عدد الطلبات',      key: 'orders',   width: 14 },
    { header: 'تاريخ التسجيل',    key: 'joinDate', width: 20 },
  ]

  const headerRow = worksheet.getRow(1)
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1a1b1e' } }

  for (const c of customers) {
    worksheet.addRow({
      name:     c.name || '-',
      phone:    c.phone,
      email:    c.email || '-',
      status:   c.status === 'active' ? 'نشط' : 'محظور',
      orders:   (c as any)._count.orders,
      joinDate: new Date(c.createdAt).toLocaleDateString('ar-EG'),
    })
  }

  return workbook.xlsx.writeBuffer() as unknown as Buffer
}
