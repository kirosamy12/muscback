import crypto  from 'crypto'
import bcrypt  from 'bcryptjs'

export function generateOTP(): string {
  // Cryptographically secure 6-digit number
  return String(crypto.randomInt(100000, 999999))
}

export async function hashOTP(otp: string): Promise<string> {
  return bcrypt.hash(otp, 6) // salt 6 for speed (OTPs are short-lived)
}

export async function verifyOTP(otp: string, hash: string): Promise<boolean> {
  return bcrypt.compare(otp, hash)
}

export const OTP_EXPIRY_MINUTES  = 5
export const OTP_MAX_ATTEMPTS    = 5
export const OTP_LOCK_MINUTES    = 30
