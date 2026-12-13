import { prisma }  from '../../config/database'
import { AppError } from '../../utils/AppError'

export async function validateCouponAmount(
  code: string,
  customerId: string,
  cartTotal: number,
  productIds: string[] = []
): Promise<{ valid: boolean; discountAmt: number; type: string; message?: string }> {

  const coupon = await prisma.coupon.findUnique({ where: { code: code.toUpperCase() } })
  if (!coupon) return { valid: false, discountAmt: 0, type: '', message: 'الكوبون غير موجود' }
  if (coupon.status !== 'active') return { valid: false, discountAmt: 0, type: coupon.type, message: 'الكوبون غير نشط' }

  const now = new Date()
  if (coupon.startDate > now) return { valid: false, discountAmt: 0, type: coupon.type, message: 'الكوبون لم يبدأ بعد' }
  if (coupon.endDate   < now) return { valid: false, discountAmt: 0, type: coupon.type, message: 'انتهت صلاحية الكوبون' }

  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit)
    return { valid: false, discountAmt: 0, type: coupon.type, message: 'تم استنفاد الكوبون' }

  const userUsage = await prisma.couponUsage.count({ where: { couponId: coupon.id, customerId } })
  if (userUsage >= coupon.usageLimitPerUser)
    return { valid: false, discountAmt: 0, type: coupon.type, message: 'تجاوزت حد الاستخدام' }

  if (cartTotal < Number(coupon.minOrder))
    return { valid: false, discountAmt: 0, type: coupon.type, message: `الحد الأدنى للطلب ${coupon.minOrder} جم` }

  let discountAmt = 0
  if (coupon.type === 'PERCENTAGE') {
    discountAmt = cartTotal * (Number(coupon.value) / 100)
    if (coupon.maxDiscount) discountAmt = Math.min(discountAmt, Number(coupon.maxDiscount))
  } else if (coupon.type === 'FIXED') {
    discountAmt = Number(coupon.value)
  }

  return { valid: true, discountAmt: Math.round(discountAmt), type: coupon.type }
}

export async function validateCouponEndpoint(code: string, customerId: string | undefined, cartTotal: number, productIds: string[]) {
  if (!customerId) {
    // anonymous — just check basic validity
    const coupon = await prisma.coupon.findUnique({ where: { code: code.toUpperCase() } })
    if (!coupon || coupon.status !== 'active') return { valid: false, discountAmt: 0, message: 'الكوبون غير صالح' }
    if (coupon.startDate > new Date() || coupon.endDate < new Date())
      return { valid: false, discountAmt: 0, message: 'الكوبون غير نشط' }
    if (cartTotal < Number(coupon.minOrder))
      return { valid: false, discountAmt: 0, message: `الحد الأدنى ${coupon.minOrder} جم` }
    let d = coupon.type === 'PERCENTAGE'
      ? Math.min(cartTotal * Number(coupon.value) / 100, coupon.maxDiscount ? Number(coupon.maxDiscount) : Infinity)
      : coupon.type === 'FIXED' ? Number(coupon.value) : 0
    return { valid: true, discountAmt: Math.round(d), type: coupon.type }
  }
  return validateCouponAmount(code, customerId, cartTotal, productIds)
}
