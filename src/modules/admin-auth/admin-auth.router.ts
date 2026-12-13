import { Router } from 'express'
import { validate }       from '../../middleware/validate'
import { loginRateLimit } from '../../middleware/rateLimit'
import { requireAdmin }   from '../../middleware/adminAuth'
import * as ctrl          from './admin-auth.controller'
import { loginSchema, refreshSchema, changePasswordSchema } from './admin-auth.schema'

export const adminAuthRouter = Router()

// POST /api/admin/auth/login
adminAuthRouter.post('/login',           loginRateLimit, validate(loginSchema), ctrl.login)

// POST /api/admin/auth/refresh
adminAuthRouter.post('/refresh',         validate(refreshSchema), ctrl.refresh)

// POST /api/admin/auth/logout
adminAuthRouter.post('/logout',          requireAdmin(), ctrl.logout)

// GET  /api/admin/auth/me
adminAuthRouter.get('/me',               requireAdmin(), ctrl.getMe)

// POST /api/admin/auth/change-password
adminAuthRouter.post('/change-password', requireAdmin(), validate(changePasswordSchema), ctrl.changePassword)
