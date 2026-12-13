import { Router }      from 'express'
import { requireAdmin } from '../../middleware/adminAuth'
import * as svc         from './analytics.service'
import { ok }           from '../../utils/response'

export const analyticsRouter = Router()

analyticsRouter.get('/overview',       requireAdmin(), async (req, res, next) => {
  try { ok(res, await svc.getDashboardOverview()) } catch (e) { next(e) }
})

analyticsRouter.get('/revenue',        requireAdmin(), async (req, res, next) => {
  try { ok(res, await svc.getRevenueChart((req.query.period as any) || '30d')) } catch (e) { next(e) }
})

analyticsRouter.get('/top-products',   requireAdmin(), async (req, res, next) => {
  try { ok(res, await svc.getTopProducts(Number(req.query.limit) || 10)) } catch (e) { next(e) }
})

analyticsRouter.get('/top-categories', requireAdmin(), async (req, res, next) => {
  try { ok(res, await svc.getTopCategories(Number(req.query.limit) || 8)) } catch (e) { next(e) }
})

analyticsRouter.get('/orders-status',  requireAdmin(), async (req, res, next) => {
  try { ok(res, await svc.getOrdersByStatus()) } catch (e) { next(e) }
})

analyticsRouter.get('/revenue-by-gov', requireAdmin(), async (req, res, next) => {
  try { ok(res, await svc.getRevenueByGov()) } catch (e) { next(e) }
})

analyticsRouter.get('/customer-growth', requireAdmin(), async (req, res, next) => {
  try { ok(res, await svc.getCustomerGrowth((req.query.period as any) || '30d')) } catch (e) { next(e) }
})

analyticsRouter.get('/low-stock',      requireAdmin('manage_inventory'), async (req, res, next) => {
  try { ok(res, await svc.getLowStockProducts(Number(req.query.threshold) || 10)) } catch (e) { next(e) }
})

analyticsRouter.get('/payments', requireAdmin(), async (req, res, next) => {
  try { ok(res, await svc.getPaymentAnalytics()) } catch (e) { next(e) }
})

analyticsRouter.get('/sales', requireAdmin(), async (req, res, next) => {
  try { ok(res, await svc.getSalesAnalytics(req.query)) } catch (e) { next(e) }
})
