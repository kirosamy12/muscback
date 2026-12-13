import { Router }      from 'express'
import { requireAdmin } from '../../middleware/adminAuth'
import { listAuditLogs } from './audit.service'

export const auditRouter = Router()

auditRouter.get('/', requireAdmin('manage_admins'), async (req, res, next) => {
  try {
    const result = await listAuditLogs(req.query)
    res.json({ success: true, data: (result as any).logs, pagination: (result as any).pagination })
  } catch (e) { next(e) }
})
