import { Request, Response, NextFunction } from 'express'
import * as service from './products.service'
import { deleteImage } from '../../utils/upload'
import { ok, created, paginated, noContent } from '../../utils/response'

// ── Store ─────────────────────────────────────────────────────────────────────

export const list = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await service.listProducts(req.query, req.customer?.id)
    res.json({ success: true, data: (result as any).products, pagination: (result as any).pagination })
  } catch (err) { next(err) }
}

export const getBySlug = async (req: Request, res: Response, next: NextFunction) => {
  try {
    ok(res, await service.getProductBySlug(req.params.slug, req.customer?.id))
  } catch (err) { next(err) }
}

export const featured = async (req: Request, res: Response, next: NextFunction) => {
  try {
    ok(res, await service.getFeaturedProducts())
  } catch (err) { next(err) }
}

export const related = async (req: Request, res: Response, next: NextFunction) => {
  try {
    ok(res, await service.getRelatedProducts(req.params.id))
  } catch (err) { next(err) }
}

// ── Admin ─────────────────────────────────────────────────────────────────────

export const adminList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await service.adminListProducts(req.query)
    res.json({ success: true, data: (result as any).products, pagination: (result as any).pagination })
  } catch (err) { next(err) }
}

export const adminGetById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    ok(res, await service.adminGetProductById(req.params.id))
  } catch (err) { next(err) }
}

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const brandId = req.admin?.role === 'BRAND' ? req.admin.brandId : null
    const product = await service.createProduct(req.body, brandId)
    res.status(201).json({ success: true, data: product })
  } catch (err) { next(err) }
}

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await service.updateProduct(req.params.id, req.body, req.admin!.id)
    ok(res, product)
  } catch (err) { next(err) }
}

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await service.deleteProduct(req.params.id)
    noContent(res)
  } catch (err) { next(err) }
}

export const updateStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status } = req.body
    if (!['ACTIVE','HIDDEN','DRAFT'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'حالة غير صحيحة' } })
    }
    ok(res, await service.updateProductStatus(req.params.id, status))
  } catch (err) { next(err) }
}

export const addImages = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const images = await service.addProductImages(req.params.id, req.body.images)
    res.status(201).json({ success: true, data: images })
  } catch (err) { next(err) }
}

export const removeImage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { publicId } = await service.removeProductImage(req.params.id, req.params.imageId)
    if (publicId) await deleteImage(publicId).catch(() => {})
    noContent(res)
  } catch (err) { next(err) }
}

export const reorderImages = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await service.reorderProductImages(req.params.id, req.body.items)
    ok(res, null, 'تم إعادة ترتيب الصور')
  } catch (err) { next(err) }
}

export const getStockMovements = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await service.getStockMovements(req.params.id, req.query)
    res.json({ success: true, data: (result as any).movements, pagination: (result as any).pagination })
  } catch (err) { next(err) }
}

export const adjustStock = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { qty, type, reason } = req.body
    const byName = req.admin?.name || 'Admin'
    ok(res, await service.adjustStock(req.params.id, qty, type, reason, byName))
  } catch (err) { next(err) }
}

export const duplicate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const copy = await service.duplicateProduct(req.params.id)
    res.status(201).json({ success: true, data: copy })
  } catch (err) { next(err) }
}

export const bulk = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { ids, action, value } = req.body
    ok(res, await service.bulkProducts(ids, action, value))
  } catch (err) { next(err) }
}

export const validateSlug = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slug      = req.query.slug as string
    const excludeId = req.query.excludeId as string | undefined
    if (!slug) return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'slug مطلوب' } })
    ok(res, await service.validateSlug(slug, excludeId))
  } catch (err) { next(err) }
}
