import { z } from 'zod'

export const sendOtpSchema = z.object({
  body: z.object({
    phone: z.string()
      .regex(/^01[0-9]{9}$/, 'رقم الهاتف يجب أن يكون 11 رقماً ويبدأ بـ 01')
  })
})

export const verifyOtpSchema = z.object({
  body: z.object({
    phone: z.string()
      .regex(/^01[0-9]{9}$/, 'رقم الهاتف يجب أن يكون 11 رقماً'),
    otp: z.string()
      .length(6, 'OTP يجب أن يكون 6 أرقام')
      .regex(/^\d{6}$/, 'OTP يجب أن يكون أرقاماً فقط')
  })
})

export const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(10, 'refreshToken مطلوب')
  })
})
