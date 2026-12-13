import { Router }          from 'express'
import { validate }         from '../../middleware/validate'
import { optionalCustomer } from '../../middleware/auth'
import { requireAdmin }     from '../../middleware/adminAuth'
import * as ctrl            from './products.controller'
import { listProductsSchema, createProductSchema, updateProductSchema } from './products.schema'

// ── Store routes ──────────────────────────────────────────────────────────────
export const productsRouter = Router()

productsRouter.get('/',             validate(listProductsSchema), optionalCustomer, ctrl.list)
productsRouter.get('/featured',     optionalCustomer, ctrl.featured)
productsRouter.get('/related/:id',  ctrl.related)
productsRouter.get('/:slug',        optionalCustomer, ctrl.getBySlug)

// ── Admin routes ──────────────────────────────────────────────────────────────
export const adminProductsRouter = Router()

adminProductsRouter.get('/validate-slug',  requireAdmin('view_all_products'), ctrl.validateSlug)
adminProductsRouter.patch('/bulk',         requireAdmin('edit_product'),      ctrl.bulk)
adminProductsRouter.get('/',          requireAdmin('view_all_products'), validate(listProductsSchema), ctrl.adminList)
adminProductsRouter.post('/',         requireAdmin('create_product'),    validate(createProductSchema), ctrl.create)
adminProductsRouter.get('/:id',       requireAdmin('view_all_products'), ctrl.adminGetById)
adminProductsRouter.put('/:id',       requireAdmin('edit_product'),      validate(updateProductSchema), ctrl.update)
adminProductsRouter.delete('/:id',    requireAdmin('delete_product'),    ctrl.remove)
adminProductsRouter.patch('/:id/status',   requireAdmin('edit_product'),   ctrl.updateStatus)
adminProductsRouter.post('/:id/duplicate', requireAdmin('create_product'), ctrl.duplicate)
adminProductsRouter.post('/:id/images',    requireAdmin('edit_product'),   ctrl.addImages)
adminProductsRouter.delete('/:id/images/:imageId', requireAdmin('edit_product'), ctrl.removeImage)
adminProductsRouter.patch('/:id/images/reorder',   requireAdmin('edit_product'), ctrl.reorderImages)
adminProductsRouter.get('/:id/stock',    requireAdmin('view_all_products'), ctrl.getStockMovements)
adminProductsRouter.post('/:id/stock',   requireAdmin('manage_inventory'),  ctrl.adjustStock)
