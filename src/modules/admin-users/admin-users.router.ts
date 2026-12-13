import { Router }      from 'express'
import { requireAdmin } from '../../middleware/adminAuth'
import * as svc         from './admin-users.service'
import { ok, noContent } from '../../utils/response'

export const adminUsersRouter = Router()

adminUsersRouter.get('/', requireAdmin('manage_admins'), async (req, res, next) => {
  try {
    const result = await svc.listAdminUsers(req.query)
    res.json({ success: true, data: (result as any).users, pagination: (result as any).pagination })
  } catch (e) { next(e) }
})

adminUsersRouter.get('/:id', requireAdmin('manage_admins'), async (req, res, next) => {
  try { ok(res, await svc.getAdminUser(req.params.id)) } catch (e) { next(e) }
})

adminUsersRouter.post('/', requireAdmin('manage_admins'), async (req, res, next) => {
  try {
    const user = await svc.createAdminUser(req.body)
    res.status(201).json({ success: true, data: user })
  } catch (e) { next(e) }
})

adminUsersRouter.put('/:id', requireAdmin('manage_admins'), async (req, res, next) => {
  try { ok(res, await svc.updateAdminUser(req.params.id, req.body, req.admin!.id)) } catch (e) { next(e) }
})

adminUsersRouter.delete('/:id', requireAdmin('manage_admins'), async (req, res, next) => {
  try { await svc.deleteAdminUser(req.params.id, req.admin!.id); noContent(res) } catch (e) { next(e) }
})

adminUsersRouter.post('/:id/reset-password', requireAdmin('manage_admins'), async (req, res, next) => {
  try {
    const result = await svc.resetAdminPassword(req.params.id, req.admin!.id)
    ok(res, result)
  } catch (e) { next(e) }
})

adminUsersRouter.patch('/:id/status', requireAdmin('manage_admins'), async (req, res, next) => {
  try {
    const { status } = req.body
    if (!['active', 'disabled'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'الحالة غير صحيحة' } })
    }
    ok(res, await svc.updateAdminUser(req.params.id, { status }, req.admin!.id))
  } catch (e) { next(e) }
})
