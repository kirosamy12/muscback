import { prisma }    from '../../config/database'
import { AppError }   from '../../utils/AppError'
import { getPagination, formatPagination } from '../../utils/paginate'
import { createNotification } from '../notifications/notifications.service'

// ── List inventory ────────────────────────────────────────────────────────────

export async function listInventory(filters: any) {
  const { page, limit, skip } = getPagination(filters)

  const where: any = { deletedAt: null }
  if (filters.brandId)    where.brandId    = filters.brandId
  if (filters.categoryId) where.categoryId = filters.categoryId
  if (filters.search) {
    where.OR = [
      { nameAr: { contains: filters.search, mode: 'insensitive' } },
      { sku:    { contains: filters.search, mode: 'insensitive' } },
    ]
  }
  if (filters.status === 'out') {
    where.trackStock = true
    where.stock      = 0
  } else if (filters.status === 'low') {
    where.trackStock = true
    where.stock      = { gt: 0, lte: 10 }   // approximate — real check in map
  } else if (filters.status === 'ok') {
    where.stock = { gt: 10 }
  }

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      skip,
      take:    limit,
      orderBy: filters.sort === 'stock' ? { stock: filters.dir || 'asc' } : { updatedAt: 'desc' },
      select: {
        id:             true,
        nameAr:         true,
        sku:            true,
        stock:          true,
        stockThreshold: true,
        trackStock:     true,
        status:         true,
        updatedAt:      true,
        images:  { where: { isMain: true }, take: 1, select: { urlThumb: true } },
        category:{ select: { nameAr: true } },
        brand:   { select: { name: true } },
      },
    }),
  ])

  const items = products.map((p: any) => ({
    productId:    p.id,
    nameAr:       p.nameAr,
    sku:          p.sku,
    categoryName: p.category?.nameAr || '',
    brandName:    p.brand?.name || '',
    stock:        p.stock,
    stockThreshold: p.stockThreshold,
    trackStock:   p.trackStock,
    status:       !p.trackStock ? 'ok' : p.stock === 0 ? 'out' : p.stock <= p.stockThreshold ? 'low' : 'ok',
    mainImage:    p.images[0]?.urlThumb || null,
    lastUpdated:  p.updatedAt,
  }))

  return { items, pagination: formatPagination(total, page, limit) }
}

// ── Adjust stock ──────────────────────────────────────────────────────────────

export async function setStock(productId: string, quantity: number, type: string, reason: string, byId: string, byName: string) {
  const product = await prisma.product.findFirst({ where: { id: productId, deletedAt: null } })
  if (!product) throw new AppError(404, 'NOT_FOUND', 'المنتج غير موجود')

  const before = product.stock
  const qty    = quantity - before   // delta
  const after  = quantity

  await prisma.$transaction([
    prisma.product.update({ where: { id: productId }, data: { stock: after } }),
    prisma.stockMovement.create({
      data: {
        productId,
        type:   type as any,
        qty:    Math.abs(qty),
        before,
        after,
        reason,
        byId,
        byName,
      },
    }),
  ])

  // Notify if low or out
  if (after === 0) {
    await createNotification('low_stock', { productId, productName: product.nameAr, stock: after, threshold: product.stockThreshold })
  } else if (after <= product.stockThreshold && before > product.stockThreshold) {
    await createNotification('low_stock', { productId, productName: product.nameAr, stock: after, threshold: product.stockThreshold })
  }

  return { before, after, delta: qty }
}

// ── Get stock movements ───────────────────────────────────────────────────────

export async function listMovements(filters: any) {
  const { page, limit, skip } = getPagination(filters)

  const where: any = {}
  if (filters.productId) where.productId = filters.productId
  if (filters.type)      where.type      = filters.type
  if (filters.from || filters.to) {
    where.createdAt = {}
    if (filters.from) where.createdAt.gte = new Date(filters.from as string)
    if (filters.to)   where.createdAt.lte = new Date(filters.to as string)
  }

  const [total, movements] = await Promise.all([
    prisma.stockMovement.count({ where }),
    prisma.stockMovement.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { createdAt: 'desc' },
      include: { product: { select: { nameAr: true, sku: true } } },
    }),
  ])

  return { movements, pagination: formatPagination(total, page, limit) }
}

// ── Bulk import from parsed rows ──────────────────────────────────────────────

export async function bulkImportStock(rows: { sku: string; quantity: number; type: string; note?: string }[], byId: string, byName: string) {
  const errors: { row: number; sku: string; message: string }[] = []
  let processed = 0

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    try {
      const product = await prisma.product.findFirst({ where: { sku: row.sku.toUpperCase(), deletedAt: null } })
      if (!product) { errors.push({ row: i + 2, sku: row.sku, message: 'SKU غير موجود' }); continue }
      if (!Number.isInteger(row.quantity) || row.quantity < 0) { errors.push({ row: i + 2, sku: row.sku, message: 'الكمية يجب أن تكون صفر أو أكثر' }); continue }

      await setStock(product.id, row.quantity, row.type || 'MANUAL', row.note || 'استيراد', byId, byName)
      processed++
    } catch {
      errors.push({ row: i + 2, sku: row.sku, message: 'خطأ غير متوقع' })
    }
  }

  return { processed, errors }
}
