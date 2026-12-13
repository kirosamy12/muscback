import { Customer, AdminUser } from '@prisma/client'

declare global {
  namespace Express {
    interface Request {
      customer?: Customer
      admin?:    AdminUser
    }
  }
}

export {}
