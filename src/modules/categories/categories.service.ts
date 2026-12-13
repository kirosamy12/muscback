import { prisma }  from '../../config/database'
import { cacheGet, cacheSet, CacheKeys, CACHE_TTL } from '../../utils/cache'
import { AppError }  from '../../utils/AppError'
import { slugify }   from '../../utils/slugify'

export async function getCategoriesTree() {
  const cacheKey = CacheKeys.categories()
  const cached   = await cacheGet(cacheKey)
  if (cached) return cached

  const all = await prisma.category.findMany({
    where:   { isVisible: true },
    orderBy: { order: 'asc' },
    include: { _count: { select: { products: true } } },
  })

  // Build tree
  const roots = all.filter((c: any) => !c.parentId).map((c: any) => ({
    ...c,
    productCount: c._count.products,
    children: all.filter((child: any) => child.parentId === c.id).map((child: any) => ({
      ...child,
      productCount: child._count.products,
    })),
  }))

  await cacheSet(cacheKey, roots, CACHE_TTL.CATEGORIES)
  return roots
}

export async function getCategoryBySlug(slug: string) {
  const cat = await prisma.category.findUnique({
    where:   { slug, isVisible: true },
    include: {
      children: { where: { isVisible: true }, orderBy: { order: 'asc' } }
    }
  })
  if (!cat) throw new AppError(404, 'NOT_FOUND', 'الفئة غير موجودة')
  return cat
}

export async function createCategory(data: any) {
  const slug = data.slug || slugify(data.nameAr)
  return prisma.category.create({
    data: { nameAr: data.nameAr, nameEn: data.nameEn, slug, image: data.image, parentId: data.parentId, order: data.order ?? 0, isVisible: data.isVisible ?? true }
  })
}

export async function updateCategory(id: string, data: any) {
  return prisma.category.update({ where: { id }, data })
}

export async function deleteCategory(id: string) {
  const count = await prisma.product.count({ where: { categoryId: id, deletedAt: null } })
  if (count > 0) throw new AppError(409, 'CONFLICT', `لا يمكن الحذف، الفئة تحتوي على ${count} منتج`)
  return prisma.category.delete({ where: { id } })
}

export async function reorderCategories(items: { id: string; parentId?: string | null; order: number }[]) {
  await Promise.all(items.map(item =>
    prisma.category.update({ where: { id: item.id }, data: { parentId: item.parentId ?? null, order: item.order } })
  ))
}
