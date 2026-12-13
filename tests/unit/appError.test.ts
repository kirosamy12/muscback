import { describe, it, expect } from 'vitest'
import { AppError } from '../../src/utils/AppError'

describe('AppError', () => {
  it('creates error with correct properties', () => {
    const err = new AppError(400, 'VALIDATION_ERROR', 'بيانات غير صحيحة')
    expect(err.statusCode).toBe(400)
    expect(err.code).toBe('VALIDATION_ERROR')
    expect(err.message).toBe('بيانات غير صحيحة')
    expect(err.name).toBe('AppError')
  })

  it('stores fields when provided', () => {
    const fields = { email: 'إيميل غير صحيح', name: 'الاسم مطلوب' }
    const err    = new AppError(422, 'VALIDATION_ERROR', 'خطأ', fields)
    expect(err.fields).toEqual(fields)
  })

  it('fields is undefined when not provided', () => {
    const err = new AppError(404, 'NOT_FOUND', 'غير موجود')
    expect(err.fields).toBeUndefined()
  })

  it('is instance of Error', () => {
    const err = new AppError(500, 'SERVER_ERROR', 'خطأ')
    expect(err instanceof Error).toBe(true)
    expect(err instanceof AppError).toBe(true)
  })

  it('has stack trace', () => {
    const err = new AppError(400, 'BAD_REQUEST', 'خطأ')
    expect(err.stack).toBeDefined()
  })
})
