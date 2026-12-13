import { Router }          from 'express'
import { requireCustomer } from '../../middleware/auth'
import { ok, noContent }   from '../../utils/response'
import * as svc            from './cart.service'

export const cartRouter = Router()

cartRouter.use(requireCustomer)

cartRouter.get('/', async (req, res, next) => {
  try { ok(res, await svc.getCart(req.customer!.id)) } catch (e) { next(e) }
})

cartRouter.post('/items', async (req, res, next) => {
  try { ok(res, await svc.addItem(req.customer!.id, req.body)) } catch (e) { next(e) }
})

cartRouter.patch('/items/:id', async (req, res, next) => {
  try { ok(res, await svc.updateItem(req.customer!.id, req.params.id, req.body)) } catch (e) { next(e) }
})

cartRouter.delete('/items/:id', async (req, res, next) => {
  try { ok(res, await svc.removeItem(req.customer!.id, req.params.id)) } catch (e) { next(e) }
})

cartRouter.delete('/', async (req, res, next) => {
  try { await svc.clearCart(req.customer!.id); noContent(res) } catch (e) { next(e) }
})

cartRouter.post('/validate', async (req, res, next) => {
  try { ok(res, await svc.validateCart(req.customer!.id, req.body.couponCode)) } catch (e) { next(e) }
})
