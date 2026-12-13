import { Router }      from 'express'
import { requireAdmin } from '../../middleware/adminAuth'
import * as svc         from './notifications.service'
import { ok, noContent } from '../../utils/response'

export const notificationsRouter = Router()

notificationsRouter.get('/', requireAdmin(), async (req, res, next) => {
  try {
    const result = await svc.listNotifications(req.query)
    res.json({
      success:     true,
      data:        (result as any).notifications,
      unreadCount: (result as any).unreadCount,
      pagination:  (result as any).pagination,
    })
  } catch (e) { next(e) }
})

notificationsRouter.get('/unread-count', requireAdmin(), async (req, res, next) => {
  try { ok(res, { count: await svc.getUnreadCount() }) } catch (e) { next(e) }
})

notificationsRouter.patch('/read-all', requireAdmin(), async (req, res, next) => {
  try { await svc.markAllRead(); ok(res, null, 'تم تحديد الكل كمقروء') } catch (e) { next(e) }
})

notificationsRouter.patch('/:id/read', requireAdmin(), async (req, res, next) => {
  try { ok(res, await svc.markRead(req.params.id)) } catch (e) { next(e) }
})

notificationsRouter.delete('/:id', requireAdmin(), async (req, res, next) => {
  try { await svc.deleteNotification(req.params.id); noContent(res) } catch (e) { next(e) }
})
