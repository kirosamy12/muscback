import { prisma }  from '../../config/database'
import { cacheGet, cacheSet, CacheKeys, CACHE_TTL, CacheInvalidators, cacheDel } from '../../utils/cache'
import { getPagination, formatPagination } from '../../utils/paginate'
import { slugify }   from '../../utils/slugify'
import { AppError }  from '../../utils/AppError'

// ── Helper: add computed fields ───────────────────────────────────────────────

function enrichProduct(p: any, customerId?: string) {
  return {
    ...p,
    price:       Number(p.price),
    oldPrice:    p.oldPrice ? Number(p.oldPrice) : null,
    discountPct: p.oldPrice
      ? Math.round((1 - Number(p.price) / Number(p.oldPrice)) * 100)
      : null,
    stockStatus: !p.trackStock
      ? 'available'
      : p.stock === 0
      ? 'out'
      : p.stock <= p.stockThreshold
      ? 'low'
      : 'available',
    mainImage: p.images?.[0]?.url || null,
  }
}

// ── List products (store) ─────────────────────────────────────────────────────

export async function listProducts(filters: any, customerId?: string) {
  const cacheKey = CacheKeys.productsList(filters)
  const cached   = await cacheGet(cacheKey)
  if (cached) return cached

  const { page, limit, skip } = getPagination(filters)

  const where: any = {
    status:    'ACTIVE',
    deletedAt: null,
    OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }],
  }

  if (filters.categorySlug) {
    const cat = await prisma.category.findUnique({ where: { slug: filters.categorySlug } })
    if (cat) {
      const children = await prisma.category.findMany({ where: { parentId: cat.id }, select: { id: true } })
      where.categoryId = { in: [cat.id, ...children.map((c: any) => c.id)] }
    }
  }
  if (filters.brandId)   where.brandId = filters.brandId
  if (filters.minPrice)  where.price   = { gte: Number(filters.minPrice) }
  if (filters.maxPrice)  where.price   = { ...where.price, lte: Number(filters.maxPrice) }
  if (filters.discount === 'true') where.oldPrice = { not: null }
  if (filters.search) {
    where.OR = [
      { nameAr: { contains: filters.search, mode: 'insensitive' } },
      { nameEn: { contains: filters.search, mode: 'insensitive' } },
      { sku:    { equals:   filters.search, mode: 'insensitive' } },
    ]
  }

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { [filters.sort || 'createdAt']: filters.dir || 'desc' },
      include: {
        images:   { where: { isMain: true }, take: 1, select: { url: true, urlThumb: true } },
        category: { select: { id: true, nameAr: true, slug: true } },
        brand:    { select: { id: true, name: true, slug: true, logo: true } },
      },
    })
  ])

  const result = {
    products:   products.map(p => enrichProduct(p)),
    pagination: formatPagination(total, page, limit),
  }

  await cacheSet(cacheKey, result, CACHE_TTL.PRODUCTS_LIST)
  return result
}

// ── List products (admin — all statuses) ──────────────────────────────────────

export async function adminListProducts(filters: any) {
  const { page, limit, skip } = getPagination(filters)

  const where: any = { deletedAt: null }
  if (filters.status)      where.status    = filters.status
  if (filters.brandId)     where.brandId   = filters.brandId
  if (filters.categoryId)  where.categoryId = filters.categoryId
  if (filters.search) {
    where.OR = [
      { nameAr: { contains: filters.search, mode: 'insensitive' } },
      { nameEn: { contains: filters.search, mode: 'insensitive' } },
      { sku:    { contains: filters.search, mode: 'insensitive' } },
    ]
  }
  if (filters.lowStock === 'true') {
    where.trackStock = true
    where.stock      = { lte: prisma.product.fields.stockThreshold }
  }

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { [filters.sort || 'createdAt']: filters.dir || 'desc' },
      include: {
        images:   { where: { isMain: true }, take: 1, select: { id: true, url: true, urlThumb: true } },
        category: { select: { id: true, nameAr: true, slug: true } },
        brand:    { select: { id: true, name: true, slug: true, logo: true } },
        _count:   { select: { orderItems: true } },
      },
    })
  ])

  return {
    products: products.map(p => enrichProduct(p)),
    pagination: formatPagination(total, page, limit),
  }
}

// ── Get single product ─────────────────────────────────────────────────────────

export async function getProductBySlug(slug: string, customerId?: string) {
  const cacheKey = CacheKeys.productDetail(slug)
  const cached   = await cacheGet(cacheKey)
  if (cached) {
    prisma.product.updateMany({ where: { slug, deletedAt: null }, data: { viewCount: { increment: 1 } } }).catch(() => {})
    return cached
  }

  const product = await prisma.product.findFirst({
    where: { slug, status: 'ACTIVE', deletedAt: null },
    include: {
      images:        { orderBy: { order: 'asc' } },
      variantGroups: { include: { values: { orderBy: { order: 'asc' } } }, orderBy: { order: 'asc' } },
      category:      { select: { id: true, nameAr: true, slug: true } },
      brand:         { select: { id: true, name: true, slug: true, logo: true } },
    },
  })
  if (!product) throw new AppError(404, 'NOT_FOUND', 'المنتج غير موجود')

  let isInWishlist = false
  if (customerId) {
    const wish = await prisma.wishlistItem.findUnique({
      where: { customerId_productId: { customerId, productId: product.id } }
    })
    isInWishlist = !!wish
  }

  prisma.product.update({ where: { id: product.id }, data: { viewCount: { increment: 1 } } }).catch(() => {})

  const enriched = {
    ...enrichProduct(product),
    isInWishlist,
    variantGroups: product.variantGroups.map((g: any) => ({
      ...g,
      values: g.values.map((v: any) => ({ ...v, priceOverride: v.priceOverride ? Number(v.priceOverride) : null }))
    }))
  }

  await cacheSet(cacheKey, enriched, CACHE_TTL.PRODUCT_DETAIL)
  return enriched
}

// ── Admin: get product by ID ──────────────────────────────────────────────────

export async function adminGetProductById(id: string) {
  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    include: {
      images:        { orderBy: { order: 'asc' } },
      variantGroups: { include: { values: { orderBy: { order: 'asc' } } }, orderBy: { order: 'asc' } },
      category:      { select: { id: true, nameAr: true, slug: true } },
      brand:         { select: { id: true, name: true, slug: true, logo: true } },
    },
  })
  if (!product) throw new AppError(404, 'NOT_FOUND', 'المنتج غير موجود')
  return enrichProduct(product)
}

// ── Featured products ─────────────────────────────────────────────────────────

export async function getFeaturedProducts() {
  const cacheKey = 'products:featured'
  const cached   = await cacheGet(cacheKey)
  if (cached) return cached

  const products = await prisma.product.findMany({
    where:   { status: 'ACTIVE', deletedAt: null },
    orderBy: { soldCount: 'desc' },
    take:    8,
    include: {
      images:   { where: { isMain: true }, take: 1, select: { url: true, urlThumb: true } },
      category: { select: { id: true, nameAr: true, slug: true } },
      brand:    { select: { id: true, name: true, slug: true } },
    },
  })

  const result = products.map(p => enrichProduct(p))
  await cacheSet(cacheKey, result, CACHE_TTL.PRODUCTS_LIST)
  return result
}

// ── Related products ──────────────────────────────────────────────────────────

export async function getRelatedProducts(productId: string) {
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { categoryId: true } })
  if (!product) return []

  const products = await prisma.product.findMany({
    where:   { categoryId: product.categoryId, status: 'ACTIVE', deletedAt: null, NOT: { id: productId } },
    orderBy: { soldCount: 'desc' },
    take:    6,
    include: {
      images:   { where: { isMain: true }, take: 1, select: { url: true, urlThumb: true } },
      category: { select: { id: true, nameAr: true, slug: true } },
      brand:    { select: { id: true, name: true, slug: true } },
    },
  })

  return products.map(p => enrichProduct(p))
}

// ── Admin: Create product ─────────────────────────────────────────────────────

export async function createProduct(data: any, adminBrandId?: string | null) {
  const brandId = adminBrandId || data.brandId

  let slug = data.slug || slugify(data.nameAr)
  const existing = await prisma.product.findUnique({ where: { slug } })
  if (existing) slug = `${slug}-${Date.now()}`

  const skuExists = await prisma.product.findUnique({ where: { sku: data.sku.toUpperCase() } })
  if (skuExists) throw new AppError(409, 'CONFLICT', 'SKU موجود مسبقاً')

  const product = await prisma.product.create({
    data: {
      nameAr:         data.nameAr,
      nameEn:         data.nameEn,
      slug,
      description:    data.description,
      categoryId:     data.categoryId,
      brandId,
      price:          data.price,
      oldPrice:       data.oldPrice,
      taxIncluded:    data.taxIncluded ?? true,
      sku:            data.sku.toUpperCase(),
      stock:          data.stock ?? 0,
      stockThreshold: data.stockThreshold ?? 5,
      trackStock:     data.trackStock ?? true,
      weight:         data.weight,
      dimL:           data.dimL, dimW: data.dimW, dimH: data.dimH,
      freeShipping:   data.freeShipping ?? false,
      deliveryTime:   data.deliveryTime,
      metaTitle:      data.metaTitle,
      metaDesc:       data.metaDesc,
      status:         data.status ?? 'DRAFT',
      publishAt:      data.publishAt ? new Date(data.publishAt) : null,
      variantGroups: {
        create: (data.variantGroups || []).map((g: any) => ({
          name: g.name, order: g.order ?? 0,
          values: { create: g.values.map((v: any) => ({ label: v.label, hex: v.hex, priceOverride: v.priceOverride, stock: v.stock, sku: v.sku, order: v.order ?? 0 })) }
        }))
      }
    },
    include: { variantGroups: { include: { values: true } }, images: true }
  })

  if ((data.stock || 0) > 0) {
    await prisma.stockMovement.create({
      data: { productId: product.id, type: 'RECEIVE', qty: data.stock, before: 0, after: data.stock, reason: 'إضافة منتج', byName: 'النظام' }
    })
  }

  await CacheInvalidators.products()
  return product
}

// ── Admin: Update product ─────────────────────────────────────────────────────

export async function updateProduct(id: string, data: any, adminId: string) {
  const existing = await prisma.product.findFirst({ where: { id, deletedAt: null } })
  if (!existing) throw new AppError(404, 'NOT_FOUND', 'المنتج غير موجود')

  // Regenerate slug if nameAr changed
  let slug = existing.slug
  if (data.nameAr && data.nameAr !== existing.nameAr) {
    slug = data.slug || slugify(data.nameAr)
    const conflict = await prisma.product.findFirst({ where: { slug, NOT: { id } } })
    if (conflict) slug = `${slug}-${Date.now()}`
  }

  // ── Whitelist: فقط الـ fields الموجودة في الـ Product model ────────────────
  const ALLOWED_FIELDS = [
    'nameAr', 'nameEn', 'slug', 'description',
    'categoryId', 'brandId',
    'price', 'oldPrice', 'taxIncluded',
    'sku', 'stock', 'stockThreshold', 'trackStock',
    'weight', 'dimL', 'dimW', 'dimH',
    'freeShipping', 'deliveryTime',
    'metaTitle', 'metaDesc',
    'status', 'publishAt',
  ]

  const cleanData: any = { slug, updatedAt: new Date() }
  for (const field of ALLOWED_FIELDS) {
    if (data[field] !== undefined) cleanData[field] = data[field]
  }

  // إزالة fields فاضية
  if (cleanData.publishAt === '' || cleanData.publishAt === null) cleanData.publishAt = null
  else if (cleanData.publishAt) cleanData.publishAt = new Date(cleanData.publishAt)

  const updated = await prisma.product.update({
    where: { id },
    data:  cleanData,
    include: {
      images:        { orderBy: { order: 'asc' } },
      variantGroups: { include: { values: true } },
      category:      { select: { id: true, nameAr: true, slug: true } },
      brand:         { select: { id: true, name: true, slug: true, logo: true } },
    },
  })

  await CacheInvalidators.products()
  await cacheDel(CacheKeys.productDetail(existing.slug))
  return updated
}

// ── Admin: Soft delete product ────────────────────────────────────────────────

export async function deleteProduct(id: string) {
  const existing = await prisma.product.findFirst({ where: { id, deletedAt: null } })
  if (!existing) throw new AppError(404, 'NOT_FOUND', 'المنتج غير موجود')

  await prisma.product.update({ where: { id }, data: { deletedAt: new Date(), status: 'HIDDEN' } })
  await CacheInvalidators.products()
  await cacheDel(CacheKeys.productDetail(existing.slug))
}

// ── Admin: Update product status ──────────────────────────────────────────────

export async function updateProductStatus(id: string, status: string) {
  const existing = await prisma.product.findFirst({ where: { id, deletedAt: null } })
  if (!existing) throw new AppError(404, 'NOT_FOUND', 'المنتج غير موجود')

  const updated = await prisma.product.update({ where: { id }, data: { status: status as any } })
  await CacheInvalidators.products()
  await cacheDel(CacheKeys.productDetail(existing.slug))
  return updated
}

// ── Admin: Add product images ─────────────────────────────────────────────────

export async function addProductImages(productId: string, images: { url: string; urlThumb?: string; publicId?: string; isMain?: boolean }[]) {
  const product = await prisma.product.findFirst({ where: { id: productId, deletedAt: null } })
  if (!product) throw new AppError(404, 'NOT_FOUND', 'المنتج غير موجود')

  const count = await prisma.productImage.count({ where: { productId } })

  const created = await Promise.all(images.map((img, i) =>
    prisma.productImage.create({
      data: { productId, url: img.url, urlThumb: img.urlThumb, publicId: img.publicId, isMain: img.isMain ?? count + i === 0, order: count + i }
    })
  ))

  await cacheDel(CacheKeys.productDetail(product.slug))
  return created
}

// ── Admin: Remove product image ───────────────────────────────────────────────

export async function removeProductImage(productId: string, imageId: string) {
  const image = await prisma.productImage.findFirst({ where: { id: imageId, productId } })
  if (!image) throw new AppError(404, 'NOT_FOUND', 'الصورة غير موجودة')

  await prisma.productImage.delete({ where: { id: imageId } })

  const product = await prisma.product.findUnique({ where: { id: productId }, select: { slug: true } })
  if (product) await cacheDel(CacheKeys.productDetail(product.slug))

  return { publicId: image.publicId }
}

// ── Admin: Reorder product images ─────────────────────────────────────────────

export async function reorderProductImages(productId: string, items: { id: string; order: number; isMain?: boolean }[]) {
  await Promise.all(items.map(item =>
    prisma.productImage.update({ where: { id: item.id }, data: { order: item.order, isMain: item.isMain } })
  ))

  const product = await prisma.product.findUnique({ where: { id: productId }, select: { slug: true } })
  if (product) await cacheDel(CacheKeys.productDetail(product.slug))
}

// ── Admin: Get stock movements ────────────────────────────────────────────────

export async function getStockMovements(productId: string, query: any) {
  const { page, limit, skip } = getPagination(query)
  const where: any = { productId }
  if (query.type) where.type = query.type

  const [total, movements] = await Promise.all([
    prisma.stockMovement.count({ where }),
    prisma.stockMovement.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { createdAt: 'desc' },
    })
  ])

  return { movements, pagination: formatPagination(total, page, limit) }
}

// ── Admin: Adjust stock ───────────────────────────────────────────────────────

export async function adjustStock(productId: string, qty: number, type: string, reason: string, byName: string) {
  const product = await prisma.product.findFirst({ where: { id: productId, deletedAt: null } })
  if (!product) throw new AppError(404, 'NOT_FOUND', 'المنتج غير موجود')

  const before = product.stock
  const after  = type === 'RECEIVE' ? before + qty : Math.max(0, before - qty)

  await prisma.$transaction([
    prisma.product.update({ where: { id: productId }, data: { stock: after } }),
    prisma.stockMovement.create({
      data: { productId, type: type as any, qty, before, after, reason, byName }
    })
  ])

  await CacheInvalidators.products()
  return { before, after, qty }
}

// ── Admin: Duplicate product ──────────────────────────────────────────────────

export async function duplicateProduct(id: string) {
  const source = await prisma.product.findFirst({
    where:   { id, deletedAt: null },
    include: { variantGroups: { include: { values: true } }, images: true },
  })
  if (!source) throw new AppError(404, 'NOT_FOUND', 'المنتج غير موجود')

  const newSku  = `${source.sku}-COPY-${Date.now().toString().slice(-6)}`
  let   newSlug = `${source.slug}-copy`
  const conflict = await prisma.product.findUnique({ where: { slug: newSlug } })
  if (conflict) newSlug = `${newSlug}-${Date.now()}`

  const copy = await prisma.product.create({
    data: {
      nameAr:         `${source.nameAr} (نسخة)`,
      nameEn:         source.nameEn ? `${source.nameEn} (Copy)` : undefined,
      slug:           newSlug,
      description:    source.description,
      categoryId:     source.categoryId,
      brandId:        source.brandId,
      price:          source.price,
      oldPrice:       source.oldPrice,
      taxIncluded:    source.taxIncluded,
      sku:            newSku,
      stock:          0,
      stockThreshold: source.stockThreshold,
      trackStock:     source.trackStock,
      weight:         source.weight,
      dimL:           source.dimL,
      dimW:           source.dimW,
      dimH:           source.dimH,
      freeShipping:   source.freeShipping,
      deliveryTime:   source.deliveryTime,
      metaTitle:      source.metaTitle,
      metaDesc:       source.metaDesc,
      status:         'DRAFT',
      variantGroups: {
        create: source.variantGroups.map((g: any) => ({
          name:  g.name,
          order: g.order,
          values: {
            create: g.values.map((v: any) => ({
              label:         v.label,
              hex:           v.hex,
              priceOverride: v.priceOverride,
              stock:         0,
              sku:           v.sku ? `${v.sku}-COPY` : undefined,
              order:         v.order,
            })),
          },
        })),
      },
    },
    include: { variantGroups: { include: { values: true } } },
  })

  await CacheInvalidators.products()
  return copy
}

// ── Admin: Bulk action ────────────────────────────────────────────────────────

export async function bulkProducts(ids: string[], action: string, value?: number) {
  if (!ids.length) throw new AppError(400, 'VALIDATION', 'ids مطلوبة')

  switch (action) {
    case 'delete':
      await prisma.product.updateMany({ where: { id: { in: ids } }, data: { deletedAt: new Date(), status: 'HIDDEN' } })
      break
    case 'publish':
      await prisma.product.updateMany({ where: { id: { in: ids } }, data: { status: 'ACTIVE' } })
      break
    case 'hide':
      await prisma.product.updateMany({ where: { id: { in: ids } }, data: { status: 'HIDDEN' } })
      break
    case 'draft':
      await prisma.product.updateMany({ where: { id: { in: ids } }, data: { status: 'DRAFT' } })
      break
    case 'price_pct': {
      if (typeof value !== 'number') throw new AppError(400, 'VALIDATION', 'value مطلوب لـ price_pct')
      const products = await prisma.product.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true, price: true } })
      await Promise.all(products.map((p: any) =>
        prisma.product.update({
          where: { id: p.id },
          data:  { price: Math.max(1, Math.round(Number(p.price) * (1 + value / 100))) },
        })
      ))
      break
    }
    default:
      throw new AppError(400, 'VALIDATION', `action "${action}" غير معروف`)
  }

  await CacheInvalidators.products()
  return { affected: ids.length }
}

// ── Admin: Validate slug ──────────────────────────────────────────────────────

export async function validateSlug(slug: string, excludeId?: string) {
  const where: any = { slug }
  if (excludeId) where.id = { not: excludeId }
  const existing = await prisma.product.findFirst({ where })
  return { available: !existing, slug }
}
