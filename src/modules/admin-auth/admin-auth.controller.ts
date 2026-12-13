import { Request, Response, NextFunction } from 'express'
import * as service from './admin-auth.service'
import { ok, noContent } from '../../utils/response'

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await service.adminLogin(req.body.email, req.body.password)
    ok(res, result)
  } catch (err) { next(err) }
}

export const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await service.refreshAdminToken(req.body.refreshToken)
    ok(res, result)
  } catch (err) { next(err) }
}

export const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (req.admin && req.body.refreshToken)
      await service.logoutAdmin(req.admin.id, req.body.refreshToken)
    noContent(res)
  } catch (err) { next(err) }
}

export const getMe = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await service.getAdminMe(req.admin!.id)
    ok(res, result)
  } catch (err) { next(err) }
}

export const changePassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await service.changeAdminPassword(req.admin!.id, req.body.currentPassword, req.body.newPassword)
    ok(res, null, 'تم تغيير كلمة المرور')
  } catch (err) { next(err) }
}
