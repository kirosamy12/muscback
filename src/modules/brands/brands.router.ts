import { Router }      from 'express'
import { requireAdmin } from '../../middleware/adminAuth'
import * as svc         from './brands.service'
import { ok, noContent } from '../../utils/response'

export const brandsRouter = Router()

// Store: list brands (public)
brandsRouter.get('/', async (req, res, next) => {
  try { ok(res, await svc.listBrands(req.query)) } catch (e) { next(e) }
})

brandsRouter.get('/:id', async (req, res, next) => {
  try { ok(res, await svc.getBrand(req.params.id)) } catch (e) { next(e) }
})

// Admin CRUD
brandsRouter.post('/',    requireAdmin('manage_brands'), async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await svc.createBrand(req.body) }) } catch (e) { next(e) }
})

brandsRouter.put('/:id',  requireAdmin('manage_brands'), async (req, res, next) => {
  try { ok(res, await svc.updateBrand(req.params.id, req.body)) } catch (e) { next(e) }
})

brandsRouter.delete('/:id', requireAdmin('manage_brands'), async (req, res, next) => {
  try { await svc.deleteBrand(req.params.id); noContent(res) } catch (e) { next(e) }
})

brandsRouter.get('/:id/stats', requireAdmin('manage_brands'), async (req, res, next) => {
  try { ok(res, await svc.getBrandStats(req.params.id)) } catch (e) { next(e) }
})

brandsRouter.post('/:id/users', requireAdmin('manage_brands'), async (req, res, next) => {
  try {
    const { userId } = req.body
    if (!userId) return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'userId مطلوب' } })
    ok(res, await svc.assignUserToBrand(req.params.id, userId))
  } catch (e) { next(e) }
})

brandsRouter.delete('/:id/users/:userId', requireAdmin('manage_brands'), async (req, res, next) => {
  try {
    ok(res, await svc.removeUserFromBrand(req.params.id, req.params.userId))
  } catch (e) { next(e) }
})
