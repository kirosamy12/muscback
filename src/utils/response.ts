import { Response } from 'express'
import { formatPagination } from './paginate'

export const ok = (res: Response, data: any, message?: string) =>
  res.json({ success: true, data, ...(message && { message }) })

export const created = (res: Response, data: any, message?: string) =>
  res.status(201).json({ success: true, data, ...(message && { message }) })

export const noContent = (res: Response) =>
  res.status(204).send()

export const paginated = (
  res:   Response,
  data:  any[],
  total: number,
  page:  number,
  limit: number
) =>
  res.json({
    success:    true,
    data,
    pagination: formatPagination(total, page, limit),
  })
