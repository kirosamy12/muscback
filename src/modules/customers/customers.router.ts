import { Router }      from 'express'
import { requireAdmin } from '../../middleware/adminAuth'
import * as svc         from './customers.service'
import { ok }           from '../../utils/response'

export const customersRouter = Router()

// ── Static routes MUST come before /:id ───────────────────────────────────────

customersRouter.get('/', requireAdmin('view_customers'), async (req, res, next) => {
  try {
    const result = await svc.listCustomers(req.query)
    res.json({ success: true, data: (result as any).customers, pagination: (result as any).pagination })
  } catch (e) { next(e) }
})

customersRouter.get('/stats', requireAdmin('view_customers'), async (req, res, next) => {
  try { ok(res, await svc.getCustomerStats()) } catch (e) { next(e) }
})

customersRouter.get('/export', requireAdmin('export_customers'), async (req, res, next) => {
  try {
    const buffer = await svc.exportCustomersExcel(req.query)
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="customers-${Date.now()}.xlsx"`)
    res.send(buffer)
  } catch (e) { next(e) }
})

// ── Parameterized routes ───────────────────────────────────────────────────────

customersRouter.get('/:id', requireAdmin('view_customers'), async (req, res, next) => {
  try { ok(res, await svc.getCustomer(req.params.id)) } catch (e) { next(e) }
})

customersRouter.patch('/:id/status', requireAdmin('manage_customers'), async (req, res, next) => {
  try {
    const { status } = req.body
    if (!['active','blocked'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'حالة غير صحيحة' } })
    }
    ok(res, await svc.updateCustomerStatus(req.params.id, status))
  } catch (e) { next(e) }
})

customersRouter.get('/:id/orders', requireAdmin('view_customers'), async (req, res, next) => {
  try {
    const result = await svc.getCustomerOrders(req.params.id, req.query)
    res.json({ success: true, data: (result as any).orders, pagination: (result as any).pagination })
  } catch (e) { next(e) }
})
