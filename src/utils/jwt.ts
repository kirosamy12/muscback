import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import { env } from '../config/env'

export type CustomerTokenPayload = {
  sub:   string
  type:  'customer'
  phone: string
}

export type AdminTokenPayload = {
  sub:         string
  type:        'admin'
  role:        string
  permissions: string[]
  brandId?:    string | null
}

export type TokenPayload = CustomerTokenPayload | AdminTokenPayload

export function signCustomerToken(payload: Omit<CustomerTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'customer' }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as any,
  })
}

export function signAdminToken(payload: Omit<AdminTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'admin' }, env.JWT_SECRET, {
    expiresIn: env.ADMIN_JWT_EXPIRES_IN as any,
  })
}

export function signRefreshToken(sub: string, type: 'customer' | 'admin'): string {
  const expires = type === 'admin' ? env.ADMIN_JWT_REFRESH_EXPIRES_IN : env.JWT_REFRESH_EXPIRES_IN
  return jwt.sign({ sub, type }, env.JWT_REFRESH_SECRET, {
    expiresIn: expires as any,
  })
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, env.JWT_SECRET) as TokenPayload
  } catch {
    return null
  }
}

export function verifyRefreshToken(token: string): { sub: string; type: string } | null {
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET) as any
  } catch {
    return null
  }
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}
