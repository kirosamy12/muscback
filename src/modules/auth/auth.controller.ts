import { Request, Response, NextFunction } from 'express'
import * as authService from './auth.service'
import { ok } from '../../utils/response'

export const sendOtp = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.sendOtp(req.body.phone)
    ok(res, result, 'تم إرسال OTP')
  } catch (err) { next(err) }
}

export const verifyOtp = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.verifyOtp(req.body.phone, req.body.otp)
    ok(res, result)
  } catch (err) { next(err) }
}

export const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.refreshCustomerToken(req.body.refreshToken)
    ok(res, result)
  } catch (err) { next(err) }
}

export const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (req.body.refreshToken) {
      await authService.logoutCustomer(req.body.refreshToken)
    }
    ok(res, null, 'تم تسجيل الخروج')
  } catch (err) { next(err) }
}
