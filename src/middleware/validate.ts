import { Request, Response, NextFunction } from 'express'
import { AnyZodObject, ZodError } from 'zod'

export const validate = (schema: AnyZodObject) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = await schema.parseAsync({
        body:   req.body,
        query:  req.query,
        params: req.params,
      })
      // Replace with parsed (transformed) values
      req.body   = parsed.body   ?? req.body
      req.query  = parsed.query  ?? req.query
      req.params = parsed.params ?? req.params
      next()
    } catch (error) {
      if (error instanceof ZodError) {
        const fields: Record<string, string> = {}
        error.errors.forEach(e => {
          const path  = e.path.slice(1).join('.')  // remove 'body.' prefix
          if (path) fields[path] = e.message
        })
        return res.status(400).json({
          success: false,
          error: {
            code:    'VALIDATION_ERROR',
            message: 'بيانات غير صحيحة',
            fields,
          }
        })
      }
      next(error)
    }
  }
