import { describe, it, expect } from 'vitest'
import { calculateShipping } from '../../src/utils/shipping'

describe('Shipping Calculation', () => {
  it('returns default cost when no gov provided', () => {
    expect(calculateShipping(1000)).toBe(80)
  })

  it('returns default cost for unknown gov', () => {
    expect(calculateShipping(1000, 'محافظة غير موجودة')).toBe(80)
  })

  it('charges 50 EGP for Cairo', () => {
    expect(calculateShipping(500, 'القاهرة')).toBe(50)
  })

  it('charges 50 EGP for Giza', () => {
    expect(calculateShipping(500, 'الجيزة')).toBe(50)
  })

  it('free shipping for Cairo when above 2000 EGP', () => {
    expect(calculateShipping(2000, 'القاهرة')).toBe(0)
    expect(calculateShipping(2001, 'القاهرة')).toBe(0)
  })

  it('charges 100 EGP for Assiut', () => {
    expect(calculateShipping(500, 'أسيوط')).toBe(100)
  })

  it('charges 80 EGP for Alexandria', () => {
    expect(calculateShipping(500, 'الإسكندرية')).toBe(80)
  })

  it('free shipping for Upper Egypt above 3000 EGP', () => {
    expect(calculateShipping(3000, 'أسيوط')).toBe(0)
  })

  it('still charges for Upper Egypt below 3000', () => {
    expect(calculateShipping(2999, 'أسيوط')).toBe(100)
  })

  it('handles null gov', () => {
    expect(calculateShipping(1000, null)).toBe(80)
  })
})
