import bcrypt from 'bcryptjs'
import { env } from '../config/env'

export const hashPassword    = (p: string): Promise<string> => bcrypt.hash(p, env.BCRYPT_SALT_ROUNDS)
export const comparePassword = (p: string, h: string): Promise<boolean> => bcrypt.compare(p, h)
