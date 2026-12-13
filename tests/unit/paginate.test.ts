import { describe, it, expect } from 'vitest'
import { getPagination, formatPagination } from '../../src/utils/paginate'

describe('Paginate Utils', () => {
  describe('getPagination', () => {
    it('defaults to page=1, limit=20', () => {
      const result = getPagination({})
      expect(result.page).toBe(1)
      expect(result.limit).toBe(20)
      expect(result.skip).toBe(0)
    })

    it('calculates correct skip for page 2', () => {
      const result = getPagination({ page: 2, limit: 10 })
      expect(result.skip).toBe(10)
    })

    it('calculates correct skip for page 3 with limit 20', () => {
      const result = getPagination({ page: 3, limit: 20 })
      expect(result.skip).toBe(40)
    })

    it('caps limit at maxLimit (default 100)', () => {
      const result = getPagination({ page: 1, limit: 500 })
      expect(result.limit).toBe(100)
    })

    it('caps limit at custom maxLimit', () => {
      const result = getPagination({ page: 1, limit: 60 }, 50)
      expect(result.limit).toBe(50)
    })

    it('minimum page is 1', () => {
      const result = getPagination({ page: -5 })
      expect(result.page).toBe(1)
      expect(result.skip).toBe(0)
    })

    it('minimum limit is 1', () => {
      const result = getPagination({ page: 1, limit: 0 })
      expect(result.limit).toBe(1)
    })

    it('accepts string numbers', () => {
      const result = getPagination({ page: '3', limit: '15' })
      expect(result.page).toBe(3)
      expect(result.limit).toBe(15)
      expect(result.skip).toBe(30)
    })
  })

  describe('formatPagination', () => {
    it('calculates totalPages correctly', () => {
      const result = formatPagination(100, 1, 20)
      expect(result.totalPages).toBe(5)
      expect(result.total).toBe(100)
      expect(result.page).toBe(1)
      expect(result.limit).toBe(20)
    })

    it('rounds up totalPages', () => {
      const result = formatPagination(21, 1, 20)
      expect(result.totalPages).toBe(2)
    })

    it('totalPages is 0 for empty results', () => {
      const result = formatPagination(0, 1, 20)
      expect(result.totalPages).toBe(0)
    })

    it('totalPages is 1 for less than limit', () => {
      const result = formatPagination(5, 1, 20)
      expect(result.totalPages).toBe(1)
    })
  })
})
