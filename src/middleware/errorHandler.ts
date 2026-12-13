import { Request, Response, NextFunction } from 'express'
import { Prisma } from '@prisma/client'
import { ZodError } from 'zod'
import { AppError } from '../utils/AppError'
import { env } from '../config/env'

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  // Known app error
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: { code: err.code, message: err.message, fields: err.fields }
    })
  }

  // Zod validation error
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {}
    err.errors.forEach(e => {
      const path = e.path.slice(1).join('.')
      if (path) fields[path] = e.message
    })
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'بيانات غير صحيحة', fields }
    })
  }

  // Prisma: unique constraint violation
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = (err.meta?.target as string[])?.join(', ') || 'القيمة'
      return res.status(409).json({
        success: false,
        error: { code: 'CONFLICT', message: `${target} موجود مسبقاً` }
      })
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'العنصر غير موجود' }
      })
    }
    if (err.code === 'P2003') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_REFERENCE', message: 'المرجع غير موجود' }
      })
    }
  }

  // JWT errors
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      error: { code: 'TOKEN_EXPIRED', message: 'انتهت صلاحية الجلسة' }
    })
  }
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'الجلسة غير صالحة' }
    })
  }

  // Multer file too large
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      error: { code: 'FILE_TOO_LARGE', message: 'حجم الملف يتجاوز الحد المسموح (5MB)' }
    })
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_FIELD', message: 'حقل الملف غير صحيح' }
    })
  }

  // Log unexpected errors
  if (env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err)
  }

  // Default 500
  return res.status(500).json({
    success: false,
    error: {
      code:    'SERVER_ERROR',
      message: 'حدث خطأ في الخادم',
      ...(env.NODE_ENV === 'development' && { stack: err.stack, detail: err.message })
    }
  })
}

// Async wrapper to catch errors in async route handlers
export const asyncHandler = (fn: Function) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
