import { describe, it, expect } from 'vitest'
import {
  signCustomerToken, signAdminToken, signRefreshToken,
  verifyToken, verifyRefreshToken, hashToken
} from '../../src/utils/jwt'

describe('JWT Utils', () => {
  it('signs and verifies customer token', () => {
    const token   = signCustomerToken({ sub: 'cust-1', phone: '01210372819' })
    const payload = verifyToken(token)
    expect(payload).not.toBeNull()
    expect(payload?.type).toBe('customer')
    expect(payload?.sub).toBe('cust-1')
  })

  it('signs and verifies admin token', () => {
    const token   = signAdminToken({ sub: 'admin-1', role: 'ADMIN', permissions: ['view_all_orders'], brandId: null })
    const payload = verifyToken(token)
    expect(payload?.type).toBe('admin')
    expect(payload?.sub).toBe('admin-1')
    expect((payload as any).role).toBe('ADMIN')
  })

  it('signs and verifies customer refresh token', () => {
    const refresh  = signRefreshToken('cust-1', 'customer')
    const payload  = verifyRefreshToken(refresh)
    expect(payload?.sub).toBe('cust-1')
    expect(payload?.type).toBe('customer')
  })

  it('signs and verifies admin refresh token', () => {
    const refresh  = signRefreshToken('admin-1', 'admin')
    const payload  = verifyRefreshToken(refresh)
    expect(payload?.sub).toBe('admin-1')
    expect(payload?.type).toBe('admin')
  })

  it('returns null for invalid token', () => {
    expect(verifyToken('invalid.token.here')).toBeNull()
  })

  it('returns null for empty token', () => {
    expect(verifyToken('')).toBeNull()
  })

  it('hashes token consistently', () => {
    const token = 'some-refresh-token'
    expect(hashToken(token)).toBe(hashToken(token))
    expect(hashToken(token)).not.toBe(hashToken(token + 'x'))
  })
})
