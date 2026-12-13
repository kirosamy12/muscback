import { describe, it, expect } from 'vitest'
import { hashPassword, comparePassword } from '../../src/utils/password'

describe('Password Utils', () => {
  it('hashes a password', async () => {
    const hash = await hashPassword('MyPassword@123')
    expect(hash).not.toBe('MyPassword@123')
    expect(hash).toMatch(/^\$2[ab]\$/)  // bcrypt hash pattern
  })

  it('verifies correct password', async () => {
    const hash = await hashPassword('MyPassword@123')
    expect(await comparePassword('MyPassword@123', hash)).toBe(true)
  })

  it('rejects wrong password', async () => {
    const hash = await hashPassword('MyPassword@123')
    expect(await comparePassword('WrongPassword', hash)).toBe(false)
  })

  it('two hashes of same password are different (salt)', async () => {
    const h1 = await hashPassword('SamePass@1')
    const h2 = await hashPassword('SamePass@1')
    expect(h1).not.toBe(h2)
    expect(await comparePassword('SamePass@1', h1)).toBe(true)
    expect(await comparePassword('SamePass@1', h2)).toBe(true)
  })
})
