import { Router }      from 'express'
import { requireAdmin } from '../../middleware/adminAuth'
import * as svc         from './admin-orders.service'
import { ok, noContent } from '../../utils/response'

export const adminOrdersRouter = Router()

// ── Static routes MUST come before /:id ───────────────────────────────────────

// List
adminOrdersRouter.get('/', requireAdmin('view_orders'), async (req, res, next) => {
  try {
    const result = await svc.adminListOrders(req.query)
    res.json({ success: true, data: (result as any).orders, pagination: (result as any).pagination })
  } catch (e) { next(e) }
})

// Stats
adminOrdersRouter.get('/stats', requireAdmin('view_orders'), async (req, res, next) => {
  try { ok(res, await svc.getOrderStats()) } catch (e) { next(e) }
})

// Export Excel
adminOrdersRouter.get('/export', requireAdmin('export_orders'), async (req, res, next) => {
  try {
    const buffer = await svc.exportOrdersExcel(req.query)
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="orders-${Date.now()}.xlsx"`)
    res.send(buffer)
  } catch (e) { next(e) }
})

// Bulk update
adminOrdersRouter.patch('/bulk', requireAdmin('manage_orders'), async (req, res, next) => {
  try {
    const { ids, status } = req.body
    const adminName = req.admin?.name || 'Admin'
    ok(res, await svc.bulkUpdateOrders(ids, status, adminName))
  } catch (e) { next(e) }
})

// ── Parameterized routes ───────────────────────────────────────────────────────

// Get single
adminOrdersRouter.get('/:id', requireAdmin('view_orders'), async (req, res, next) => {
  try { ok(res, await svc.adminGetOrder(req.params.id)) } catch (e) { next(e) }
})

// Update status
adminOrdersRouter.patch('/:id/status', requireAdmin('manage_orders'), async (req, res, next) => {
  try {
    const { status, note } = req.body
    const adminName = req.admin?.name || 'Admin'
    ok(res, await svc.updateOrderStatus(req.params.id, status, note, adminName))
  } catch (e) { next(e) }
})

// Update payment status
adminOrdersRouter.patch('/:id/payment', requireAdmin('manage_orders'), async (req, res, next) => {
  try {
    const { paymentStatus } = req.body
    const adminName = req.admin?.name || 'Admin'
    ok(res, await svc.updatePaymentStatus(req.params.id, paymentStatus, adminName))
  } catch (e) { next(e) }
})

// Add note
adminOrdersRouter.post('/:id/notes', requireAdmin('view_orders'), async (req, res, next) => {
  try {
    const { note } = req.body
    const adminName = req.admin?.name || 'Admin'
    res.status(201).json({ success: true, data: await svc.addOrderNote(req.params.id, note, adminName) })
  } catch (e) { next(e) }
})
