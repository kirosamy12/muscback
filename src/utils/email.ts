import { Resend }  from 'resend'
import { env }     from '../config/env'

let resendClient: Resend | null = null

function getResend(): Resend {
  if (!resendClient) {
    resendClient = new Resend(env.RESEND_API_KEY)
  }
  return resendClient
}

export async function sendEmail({
  to, subject, html,
}: {
  to: string; subject: string; html: string
}) {
  if (!env.RESEND_API_KEY || env.NODE_ENV === 'development') {
    console.log(`\n📧 [EMAIL DEV]\n  To: ${to}\n  Subject: ${subject}\n`)
    return
  }

  const resend = getResend()
  const { error } = await resend.emails.send({
    from:    `${env.EMAIL_FROM_NAME} <${env.EMAIL_FROM_ADDRESS}>`,
    to,
    subject,
    html,
  })

  if (error) {
    console.error('Resend error:', error)
    throw new Error(`Email send failed: ${error.message}`)
  }
}

// ── Email Templates ───────────────────────────────────────────────────────────

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'الدفع عند الاستلام', CARD: 'بطاقة بنكية',
  WALLET: 'محفظة إلكترونية',  INSTALMENT: 'تقسيط',
}

export function getEmailTemplate(type: string, data: any): { subject: string; html: string } | null {
  switch (type) {

    case 'order_confirmed':
      return {
        subject: `✅ تأكيد طلبك ${data.orderNumber} من Musc Store`,
        html: `
<div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f9fafb;border-radius:12px;overflow:hidden;">
  <div style="background:#18191d;padding:24px;text-align:center;">
    <h1 style="color:white;margin:0;font-size:22px;font-weight:900;">Musc Store</h1>
  </div>
  <div style="padding:32px;background:white;">
    <h2 style="color:#18191d;margin-top:0;">شكراً لطلبك${data.customerName ? '، ' + data.customerName : ''}!</h2>
    <p style="color:#6b7280;">رقم الطلب: <strong style="color:#18191d;">${data.orderNumber}</strong></p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
      <thead>
        <tr style="background:#f9fafb;">
          <th style="padding:10px 12px;text-align:right;border-bottom:2px solid #e5e7eb;font-weight:700;">المنتج</th>
          <th style="padding:10px 12px;text-align:center;border-bottom:2px solid #e5e7eb;font-weight:700;">الكمية</th>
          <th style="padding:10px 12px;text-align:left;border-bottom:2px solid #e5e7eb;font-weight:700;">السعر</th>
        </tr>
      </thead>
      <tbody>
        ${(data.items || []).map((item: any) => `
          <tr>
            <td style="padding:10px 12px;text-align:right;border-bottom:1px solid #f3f4f6;">${item.productName}</td>
            <td style="padding:10px 12px;text-align:center;border-bottom:1px solid #f3f4f6;">×${item.qty}</td>
            <td style="padding:10px 12px;text-align:left;border-bottom:1px solid #f3f4f6;">${Number(item.total).toLocaleString()} جم</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <div style="background:#f9fafb;border-radius:8px;padding:16px;text-align:left;">
      <p style="margin:4px 0;font-size:14px;">الإجمالي: <strong style="color:#18191d;">${Number(data.total).toLocaleString()} جم</strong></p>
      <p style="margin:4px 0;font-size:14px;color:#6b7280;">طريقة الدفع: ${PAYMENT_LABELS[data.paymentMethod] || data.paymentMethod}</p>
    </div>
    ${data.address ? `
      <div style="margin-top:16px;padding:16px;border:1px solid #e5e7eb;border-radius:8px;">
        <p style="color:#6b7280;margin:0 0 4px;font-size:12px;">عنوان التوصيل:</p>
        <p style="margin:0;font-size:14px;">${data.address.address}، ${data.address.gov}</p>
      </div>
    ` : ''}
  </div>
  <div style="padding:16px;text-align:center;background:#f9fafb;">
    <p style="color:#9ca3af;font-size:12px;margin:0;">جميع الحقوق محفوظة لـ Musc Store © 2026</p>
  </div>
</div>`
      }

    case 'order_shipped':
      return {
        subject: `🚚 طلبك ${data.orderNumber} في الطريق إليك`,
        html: `
<div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
  <div style="background:#18191d;padding:24px;text-align:center;">
    <h1 style="color:white;margin:0;">Musc Store</h1>
  </div>
  <div style="padding:32px;">
    <h2>طلبك ${data.orderNumber} تم شحنه! 🚚</h2>
    <p style="color:#6b7280;">سيصل إليك قريباً. شكراً لثقتك في Musc Store.</p>
  </div>
</div>`
      }

    case 'order_delivered':
      return {
        subject: `📦 تم توصيل طلبك ${data.orderNumber} بنجاح`,
        html: `
<div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
  <div style="background:#18191d;padding:24px;text-align:center;">
    <h1 style="color:white;margin:0;">Musc Store</h1>
  </div>
  <div style="padding:32px;">
    <h2>تم توصيل طلبك ${data.orderNumber}! 🎉</h2>
    <p style="color:#6b7280;">نتمنى أن تكون راضياً عن مشترياتك.</p>
  </div>
</div>`
      }

    case 'order_cancelled':
      return {
        subject: `❌ تم إلغاء طلبك ${data.orderNumber}`,
        html: `
<div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
  <div style="background:#18191d;padding:24px;text-align:center;">
    <h1 style="color:white;margin:0;">Musc Store</h1>
  </div>
  <div style="padding:32px;">
    <h2>تم إلغاء طلبك ${data.orderNumber}</h2>
    <p style="color:#6b7280;">للاستفسار تواصل معنا.</p>
  </div>
</div>`
      }

    case 'admin_welcome':
      return {
        subject: `👋 مرحباً بك في Musc Admin`,
        html: `
<div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
  <div style="background:#18191d;padding:24px;text-align:center;">
    <h1 style="color:white;margin:0;">Musc Admin</h1>
  </div>
  <div style="padding:32px;">
    <h2>مرحباً ${data.name}!</h2>
    <p>تم إنشاء حسابك في لوحة تحكم Musc Store.</p>
    <div style="background:#f9fafb;border-radius:8px;padding:16px;margin:16px 0;">
      <p style="margin:4px 0;"><strong>الإيميل:</strong> ${data.email}</p>
      <p style="margin:4px 0;"><strong>كلمة المرور المؤقتة:</strong> <code style="background:#e5e7eb;padding:2px 6px;border-radius:4px;">${data.tempPassword}</code></p>
    </div>
    <p style="color:#dc2626;font-size:14px;">⚠️ يجب تغيير كلمة المرور عند أول دخول.</p>
    <a href="${data.adminUrl || '#'}" style="display:inline-block;background:#18191d;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px;">
      الدخول للوحة التحكم
    </a>
  </div>
</div>`
      }

    case 'password_reset':
      return {
        subject: `🔑 إعادة تعيين كلمة المرور - Musc Admin`,
        html: `
<div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
  <div style="background:#18191d;padding:24px;text-align:center;">
    <h1 style="color:white;margin:0;">Musc Admin</h1>
  </div>
  <div style="padding:32px;">
    <h2>إعادة تعيين كلمة المرور</h2>
    <p>كلمة المرور المؤقتة: <code style="background:#f3f4f6;padding:4px 10px;border-radius:6px;font-size:18px;font-weight:bold;">${data.tempPassword}</code></p>
    <p style="color:#dc2626;font-size:14px;">⚠️ يجب تغييرها عند أول دخول.</p>
  </div>
</div>`
      }

    default:
      return null
  }
}

export async function processEmail(data: any) {
  const template = getEmailTemplate(data.type, data)
  if (!template || !data.email) return
  await sendEmail({ to: data.email, ...template })
}
