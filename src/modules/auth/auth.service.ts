import { addMinutes } from 'date-fns'
import { prisma }     from '../../config/database'
import { smsQueue }   from '../../config/queue'
import { env }        from '../../config/env'
import {
  generateOTP, hashOTP, verifyOTP,
  OTP_EXPIRY_MINUTES, OTP_MAX_ATTEMPTS, OTP_LOCK_MINUTES,
} from '../../utils/otp'
import {
  signCustomerToken, signRefreshToken, verifyRefreshToken, hashToken,
} from '../../utils/jwt'
import { AppError } from '../../utils/AppError'

export async function sendOtp(phone: string) {
  let customer = await prisma.customer.findUnique({ where: { phone } })

  if (customer?.lockedUntil && customer.lockedUntil > new Date()) {
    const remaining = Math.ceil((customer.lockedUntil.getTime() - Date.now()) / 60000)
    throw new AppError(423, 'LOCKED', `الحساب مقفل، حاول بعد ${remaining} دقيقة`)
  }

  const otp      = generateOTP()
  const otpHash  = await hashOTP(otp)
  const expiry   = addMinutes(new Date(), OTP_EXPIRY_MINUTES)

  if (customer) {
    await prisma.customer.update({
      where: { phone },
      data:  { otpHash, otpExpiry: expiry, otpAttempts: 0, lockedUntil: null },
    })
  } else {
    await prisma.customer.create({
      data: { phone, otpHash, otpExpiry: expiry, otpAttempts: 0 },
    })
  }

  if (env.NODE_ENV === 'development') {
    console.log(`\n🔑 OTP for ${phone}: ${otp}\n`)
  }

  // بعت WhatsApp دايماً لو الـ Green API credentials موجودة
  if (env.GREEN_API_INSTANCE && env.GREEN_API_TOKEN) {
    const { sendOTPSMS } = await import('../../utils/sms')
    sendOTPSMS(phone, otp).catch(err =>
      console.error('WhatsApp send failed:', err.message)
    )
  } else if (env.NODE_ENV !== 'development') {
    // production بدون WhatsApp — استخدم الـ queue
    await smsQueue.add(
      { type: 'otp', phone, otp },
      { attempts: 3, backoff: { type: 'exponential', delay: 2000 } }
    )
  }

  return {
    expiresIn: OTP_EXPIRY_MINUTES * 60,
    ...(env.NODE_ENV === 'development' && { otp }), // return in dev for testing
  }
}

export async function verifyOtp(phone: string, otp: string) {
  const customer = await prisma.customer.findUnique({ where: { phone } })
  if (!customer) throw new AppError(400, 'INVALID_OTP', 'بيانات غير صحيحة')

  if (customer.status === 'blocked') throw new AppError(403, 'BLOCKED', 'تم حظر حسابك')

  if (customer.lockedUntil && customer.lockedUntil > new Date()) {
    const remaining = Math.ceil((customer.lockedUntil.getTime() - Date.now()) / 60000)
    throw new AppError(423, 'LOCKED', `الحساب مقفل، حاول بعد ${remaining} دقيقة`)
  }

  if (!customer.otpHash || !customer.otpExpiry)
    throw new AppError(400, 'NO_OTP', 'لم يتم طلب OTP، اطلب كوداً جديداً')

  if (new Date() > customer.otpExpiry)
    throw new AppError(400, 'OTP_EXPIRED', 'OTP منتهي الصلاحية، اطلب كوداً جديداً')

  const isValid = await verifyOTP(otp, customer.otpHash)

  if (!isValid) {
    const attempts   = customer.otpAttempts + 1
    const shouldLock = attempts >= OTP_MAX_ATTEMPTS
    await prisma.customer.update({
      where: { phone },
      data: {
        otpAttempts: attempts,
        lockedUntil: shouldLock ? addMinutes(new Date(), OTP_LOCK_MINUTES) : null,
      },
    })
    if (shouldLock)
      throw new AppError(423, 'LOCKED', `تجاوزت المحاولات، حاول بعد ${OTP_LOCK_MINUTES} دقيقة`)
    throw new AppError(401, 'INVALID_OTP', `OTP غير صحيح، متبقي ${OTP_MAX_ATTEMPTS - attempts} محاولات`)
  }

  const isNewCustomer = !customer.name
  const updated = await prisma.customer.update({
    where: { phone },
    data:  { otpHash: null, otpExpiry: null, otpAttempts: 0, lockedUntil: null },
  })

  const accessToken  = signCustomerToken({ sub: updated.id, phone })
  const refreshToken = signRefreshToken(updated.id, 'customer')

  await prisma.customerRefreshToken.create({
    data: {
      tokenHash:  hashToken(refreshToken),
      customerId: updated.id,
      expiresAt:  addMinutes(new Date(), 30 * 24 * 60),
    },
  })

  return {
    accessToken, refreshToken, isNewCustomer,
    customer: { id: updated.id, name: updated.name, phone: updated.phone, email: updated.email },
  }
}

export async function refreshCustomerToken(refreshToken: string) {
  const payload = verifyRefreshToken(refreshToken)
  if (!payload || payload.type !== 'customer')
    throw new AppError(401, 'INVALID_TOKEN', 'الجلسة غير صالحة')

  const stored = await prisma.customerRefreshToken.findUnique({
    where: { tokenHash: hashToken(refreshToken) }
  })
  if (!stored || stored.expiresAt < new Date())
    throw new AppError(401, 'TOKEN_EXPIRED', 'انتهت صلاحية الجلسة، سجّل الدخول مرة أخرى')

  await prisma.customerRefreshToken.delete({ where: { tokenHash: hashToken(refreshToken) } })

  const customer = await prisma.customer.findUnique({ where: { id: payload.sub } })
  if (!customer || customer.status !== 'active')
    throw new AppError(403, 'FORBIDDEN', 'الحساب غير نشط')

  const newAccess  = signCustomerToken({ sub: customer.id, phone: customer.phone })
  const newRefresh = signRefreshToken(customer.id, 'customer')

  await prisma.customerRefreshToken.create({
    data: {
      tokenHash:  hashToken(newRefresh),
      customerId: customer.id,
      expiresAt:  addMinutes(new Date(), 30 * 24 * 60),
    },
  })

  return { accessToken: newAccess, refreshToken: newRefresh }
}

export async function logoutCustomer(refreshToken: string) {
  try {
    await prisma.customerRefreshToken.deleteMany({
      where: { tokenHash: hashToken(refreshToken) }
    })
  } catch {}
}
