import { env } from '../config/env'
import axios from 'axios'

// ── تحويل الرقم المصري لـ WhatsApp format ────────────────────────────────────
// Green API بيستخدم: 201XXXXXXXXX@c.us
function toWhatsAppId(phone: string): string {
  // 01XXXXXXXXX → 201XXXXXXXXX@c.us
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.startsWith('2') ? digits : `2${digits}`
  return `${withCountry}@c.us`
}

// ── إرسال WhatsApp بـ Green API ───────────────────────────────────────────────
export async function sendWhatsApp(phone: string, message: string): Promise<void> {
  const { GREEN_API_URL, GREEN_API_INSTANCE, GREEN_API_TOKEN } = env

  // Dev mode أو مفيش credentials → اطبع في الـ terminal
  if (!GREEN_API_INSTANCE || !GREEN_API_TOKEN) {
    console.log(`📱 [WhatsApp DEV] To: ${phone} | ${message}`)
    return
  }

  const chatId = toWhatsAppId(phone)
  const url = `${GREEN_API_URL}/waInstance${GREEN_API_INSTANCE}/sendMessage/${GREEN_API_TOKEN}`

  try {
    await axios.post(url, {
      chatId,
      message,
    }, {
      timeout: 10000,
      headers: { 'Content-Type': 'application/json' },
    })
    console.log(`✅ WhatsApp sent to ${phone}`)
  } catch (err: any) {
    // لو فشل → اطبع في الـ terminal بس ما توقفش الـ app
    console.error(`❌ WhatsApp failed for ${phone}:`, err?.response?.data || err.message)
    // في dev نطبع الـ OTP في الـ terminal كـ fallback
    if (env.NODE_ENV === 'development') {
      console.log(`📱 [WhatsApp FALLBACK] To: ${phone} | ${message}`)
    }
  }
}

// ── OTP message ───────────────────────────────────────────────────────────────
export async function sendOTPSMS(phone: string, otp: string): Promise<void> {
  const message = `🔐 *Musc Store*\n\nكود التحقق الخاص بك:\n\n*${otp}*\n\nصالح لمدة 5 دقائق ⏱️\nلا تشاركه مع أحد. 🚫`
  await sendWhatsApp(phone, message)
}
