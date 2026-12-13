import { Router }          from 'express'
import { requireCustomer } from '../../middleware/auth'
import { ok }              from '../../utils/response'
import * as svc            from './orders.service'

export const ordersRouter = Router()

ordersRouter.use(requireCustomer)

ordersRouter.post('/', async (req, res, next) => {
  try {
    const result = await svc.createOrder(req.customer!.id, req.body)
    res.status(201).json({ success: true, data: result })
  } catch (e) { next(e) }
})

ordersRouter.get('/', async (req, res, next) => {
  try {
    const result = await svc.listCustomerOrders(req.customer!.id, req.query)
    res.json({ success: true, data: result.orders, pagination: result.pagination })
  } catch (e) { next(e) }
})

ordersRouter.get('/:id', async (req, res, next) => {
  try { ok(res, await svc.getCustomerOrder(req.customer!.id, req.params.id)) } catch (e) { next(e) }
})
