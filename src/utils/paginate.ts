export interface PaginationInput {
  page?:  string | number
  limit?: string | number
}

export interface PaginationResult {
  page:  number
  limit: number
  skip:  number
}

export interface PaginationMeta {
  page:       number
  limit:      number
  total:      number
  totalPages: number
}

export function getPagination(query: PaginationInput, maxLimit = 100): PaginationResult {
  const page  = Math.max(1, parseInt(String(query.page  ?? 1)))
  const limit = Math.min(maxLimit, Math.max(1, parseInt(String(query.limit ?? 20))))
  const skip  = (page - 1) * limit
  return { page, limit, skip }
}

export function formatPagination(total: number, page: number, limit: number): PaginationMeta {
  return { page, limit, total, totalPages: Math.ceil(total / limit) }
}
