import { Router }      from 'express'
import { requireAdmin } from '../../middleware/adminAuth'
import * as svc         from './categories.service'
import { ok, created, noContent } from '../../utils/response'

export const categoriesRouter = Router()

// ── Store ──────────────────────────────────────────────────────────────────────
categoriesRouter.get('/',      async (req, res, next) => { try { ok(res, await svc.getCategoriesTree()) } catch (e) { next(e) } })
categoriesRouter.get('/:slug', async (req, res, next) => { try { ok(res, await svc.getCategoryBySlug(req.params.slug)) } catch (e) { next(e) } })

// ── Admin ──────────────────────────────────────────────────────────────────────
categoriesRouter.post('/',             requireAdmin('manage_categories'), async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await svc.createCategory(req.body) }) } catch (e) { next(e) }
})
categoriesRouter.put('/:id',           requireAdmin('manage_categories'), async (req, res, next) => {
  try { ok(res, await svc.updateCategory(req.params.id, req.body)) } catch (e) { next(e) }
})
categoriesRouter.delete('/:id',        requireAdmin('manage_categories'), async (req, res, next) => {
  try { await svc.deleteCategory(req.params.id); noContent(res) } catch (e) { next(e) }
})
categoriesRouter.patch('/reorder',     requireAdmin('manage_categories'), async (req, res, next) => {
  try { await svc.reorderCategories(req.body.items); ok(res, null, 'تم إعادة الترتيب') } catch (e) { next(e) }
})
