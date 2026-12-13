import { prisma }  from '../../config/database'
import { AppError }  from '../../utils/AppError'
import { slugify }   from '../../utils/slugify'

export async function listBrands(filters: any = {}) {
  const where: any = {}
  if (filters.search) {
    where.name = { contains: filters.search, mode: 'insensitive' }
  }

  const brands = await prisma.brand.findMany({
    where,
    orderBy: { name: 'asc' },
    include: { _count: { select: { products: true } } },
  })

  return brands.map((b: any) => ({ ...b, productCount: b._count.products }))
}

export async function getBrand(id: string) {
  const brand = await prisma.brand.findUnique({
    where:   { id },
    include: { _count: { select: { products: true } } },
  })
  if (!brand) throw new AppError(404, 'NOT_FOUND', 'البراند غير موجود')
  return { ...brand, productCount: (brand as any)._count.products }
}

export async function createBrand(data: any) {
  const slug = data.slug || slugify(data.name)
  const existing = await prisma.brand.findUnique({ where: { slug } })
  if (existing) throw new AppError(409, 'CONFLICT', 'البراند موجود مسبقاً')

  return prisma.brand.create({
    data: { name: data.name, slug, logo: data.logo, description: data.description, website: data.website }
  })
}

export async function updateBrand(id: string, data: any) {
  const brand = await prisma.brand.findUnique({ where: { id } })
  if (!brand) throw new AppError(404, 'NOT_FOUND', 'البراند غير موجود')

  return prisma.brand.update({ where: { id }, data })
}

export async function deleteBrand(id: string) {
  const count = await prisma.product.count({ where: { brandId: id, deletedAt: null } })
  if (count > 0) throw new AppError(409, 'CONFLICT', `لا يمكن الحذف، البراند يحتوي على ${count} منتج`)
  return prisma.brand.delete({ where: { id } })
}

export async function getBrandStats(id: string) {
  const brand = await prisma.brand.findUnique({ where: { id } })
  if (!brand) throw new AppError(404, 'NOT_FOUND', 'البراند غير موجود')

  const [productCount, activeProducts, revenue, orderCount, users, topProduct] = await Promise.all([
    prisma.product.count({ where: { brandId: id, deletedAt: null } }),
    prisma.product.count({ where: { brandId: id, deletedAt: null, status: 'ACTIVE' } }),
    prisma.order.aggregate({
      _sum:  { total: true },
      _count: { id: true },
      where: { status: { notIn: ['CANCELLED','REFUNDED'] }, items: { some: { brandId: id } } },
    }),
    prisma.orderItem.aggregate({
      _count: { id: true },
      where:  { brandId: id },
    }),
    prisma.adminUser.findMany({
      where:  { brandId: id },
      select: { id: true, name: true, email: true, role: true, lastLogin: true, status: true },
    }),
    prisma.orderItem.groupBy({
      by:      ['productId', 'productName'],
      _sum:    { total: true },
      where:   { brandId: id },
      orderBy: { _sum: { total: 'desc' } },
      take:    1,
    }),
  ])

  return {
    productCount,
    activeProducts,
    totalSales:    Number(revenue._sum.total || 0),
    orderCount:    orderCount._count.id,
    users,
    topProduct:    topProduct[0] ? { productId: topProduct[0].productId, nameAr: topProduct[0].productName, revenue: Number(topProduct[0]._sum.total || 0) } : null,
  }
}

export async function assignUserToBrand(brandId: string, userId: string) {
  const brand = await prisma.brand.findUnique({ where: { id: brandId } })
  if (!brand) throw new AppError(404, 'NOT_FOUND', 'البراند غير موجود')

  const user = await prisma.adminUser.findUnique({ where: { id: userId } })
  if (!user) throw new AppError(404, 'NOT_FOUND', 'المستخدم غير موجود')
  if (user.role !== 'BRAND') throw new AppError(400, 'VALIDATION', 'المستخدم يجب أن يكون بدور BRAND')

  return prisma.adminUser.update({ where: { id: userId }, data: { brandId } })
}

export async function removeUserFromBrand(brandId: string, userId: string) {
  const user = await prisma.adminUser.findFirst({ where: { id: userId, brandId } })
  if (!user) throw new AppError(404, 'NOT_FOUND', 'المستخدم غير مرتبط بهذا البراند')
  return prisma.adminUser.update({ where: { id: userId }, data: { brandId: null } })
}
