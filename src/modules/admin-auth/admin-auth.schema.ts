import { z } from 'zod'

export const loginSchema = z.object({
  body: z.object({
    email:      z.string().email('إيميل غير صحيح'),
    password:   z.string().min(1, 'كلمة المرور مطلوبة'),
    rememberMe: z.boolean().optional().default(false),
  })
})

export const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(10, 'refreshToken مطلوب')
  })
})

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'كلمة المرور الحالية مطلوبة'),
    newPassword:     z.string()
      .min(8,  'كلمة المرور يجب أن تكون 8 أحرف على الأقل')
      .regex(/[a-z]/, 'يجب أن تحتوي على حرف صغير')
      .regex(/[A-Z]/, 'يجب أن تحتوي على حرف كبير')
      .regex(/[0-9]/, 'يجب أن تحتوي على رقم'),
  })
})
