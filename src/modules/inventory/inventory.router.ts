import { Router }       from 'express'
import { requireAdmin }  from '../../middleware/adminAuth'
import * as svc          from './inventory.service'
import { ok }            from '../../utils/response'
import { auditFromReq }  from '../audit/audit.service'

export const inventoryRouter = Router()

// List inventory
inventoryRouter.get('/', requireAdmin('view_inventory'), async (req, res, next) => {
  try {
    const result = await svc.listInventory(req.query)
    res.json({ success: true, data: (result as any).items, pagination: (result as any).pagination })
  } catch (e) { next(e) }
})

// Stock movements log
inventoryRouter.get('/movements', requireAdmin('view_inventory'), async (req, res, next) => {
  try {
    const result = await svc.listMovements(req.query)
    res.json({ success: true, data: (result as any).movements, pagination: (result as any).pagination })
  } catch (e) { next(e) }
})

// Adjust stock for one product
inventoryRouter.patch('/:productId', requireAdmin('update_stock'), async (req, res, next) => {
  try {
    const { quantity, type, reason } = req.body
    if (typeof quantity !== 'number' || quantity < 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'الكمية غير صحيحة' } })
    }
    const byId   = req.admin!.id
    const byName = req.admin!.name
    const result = await svc.setStock(req.params.productId, quantity, type || 'MANUAL', reason || '', byId, byName)
    await auditFromReq(req, 'UPDATE_STOCK', 'product', req.params.productId, { before: result.before }, { after: result.after })
    ok(res, result)
  } catch (e) { next(e) }
})

// Bulk import (JSON rows — Excel parsing done on frontend or via dedicated route)
inventoryRouter.post('/import', requireAdmin('import_inventory'), async (req, res, next) => {
  try {
    const rows = req.body.rows   // [{ sku, quantity, type, note }]
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'rows مطلوبة' } })
    }
    if (rows.length > 500) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'الحد الأقصى 500 صف' } })
    }
    const result = await svc.bulkImportStock(rows, req.admin!.id, req.admin!.name)
    ok(res, result)
  } catch (e) { next(e) }
})
