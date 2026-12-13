import { Router } from 'express'
import { validate }       from '../../middleware/validate'
import { otpRateLimit, loginRateLimit } from '../../middleware/rateLimit'
import { requireCustomer }  from '../../middleware/auth'
import * as ctrl            from './auth.controller'
import { sendOtpSchema, verifyOtpSchema, refreshSchema } from './auth.schema'

export const authRouter = Router()

// POST /api/auth/send-otp
authRouter.post('/send-otp', otpRateLimit, validate(sendOtpSchema), ctrl.sendOtp)

// POST /api/auth/verify-otp
authRouter.post('/verify-otp', loginRateLimit, validate(verifyOtpSchema), ctrl.verifyOtp)

// POST /api/auth/refresh
authRouter.post('/refresh', validate(refreshSchema), ctrl.refresh)

// POST /api/auth/logout  (optional auth)
authRouter.post('/logout', ctrl.logout)
