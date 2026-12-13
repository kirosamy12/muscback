import { describe, it, expect } from 'vitest'
import { generateOTP, hashOTP, verifyOTP, OTP_EXPIRY_MINUTES, OTP_MAX_ATTEMPTS } from '../../src/utils/otp'

describe('OTP Utils', () => {
  it('generates a 6-digit number string', () => {
    const otp = generateOTP()
    expect(otp).toMatch(/^\d{6}$/)
  })

  it('generates unique OTPs each time', () => {
    const otps = new Set(Array.from({ length: 100 }, () => generateOTP()))
    expect(otps.size).toBeGreaterThan(90)  // should be very diverse
  })

  it('hashes OTP and verifies correctly', async () => {
    const otp  = generateOTP()
    const hash = await hashOTP(otp)
    expect(hash).not.toBe(otp)
    expect(await verifyOTP(otp, hash)).toBe(true)
  })

  it('rejects wrong OTP', async () => {
    const otp   = generateOTP()
    const hash  = await hashOTP(otp)
    const wrong = otp === '123456' ? '654321' : '123456'
    expect(await verifyOTP(wrong, hash)).toBe(false)
  })

  it('exports correct constants', () => {
    expect(OTP_EXPIRY_MINUTES).toBe(5)
    expect(OTP_MAX_ATTEMPTS).toBe(5)
  })
})
