import { PrismaClient } from '@prisma/client'
import bcrypt           from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // ── Super Admin ────────────────────────────────────────────────────────────
  const superAdmin = await prisma.adminUser.upsert({
    where:  { email: 'super@musc-store.com' },
    update: {},
    create: {
      name:         'Super Admin',
      email:        'super@musc-store.com',
      passwordHash: await bcrypt.hash('SuperAdmin@123', 12),
      role:         'SUPER_ADMIN',
      permissions:  [],
    }
  })
  console.log('✅ Super Admin:', superAdmin.email)

  // ── Categories ─────────────────────────────────────────────────────────────
  const electrical = await prisma.category.upsert({
    where:  { slug: 'electrical' },
    update: {},
    create: { nameAr: 'الأجهزة الكهربائية', nameEn: 'Electrical Appliances', slug: 'electrical', order: 0 },
  })

  const sanitary = await prisma.category.upsert({
    where:  { slug: 'sanitary' },
    update: {},
    create: { nameAr: 'المنتجات الصحية', nameEn: 'Sanitary Products', slug: 'sanitary', order: 1 },
  })

  const subcats = [
    { nameAr: 'تلفزيونات',   nameEn: 'Televisions', slug: 'televisions',  parentId: electrical.id, order: 0 },
    { nameAr: 'غسالات',      nameEn: 'Washers',      slug: 'washers',      parentId: electrical.id, order: 1 },
    { nameAr: 'ثلاجات',      nameEn: 'Fridges',      slug: 'fridges',      parentId: electrical.id, order: 2 },
    { nameAr: 'تكييفات',     nameEn: 'AC',           slug: 'ac',           parentId: electrical.id, order: 3 },
    { nameAr: 'بوتجازات',    nameEn: 'Ovens',        slug: 'ovens',        parentId: electrical.id, order: 4 },
    { nameAr: 'أطقم صحي',   nameEn: 'Sanitary Sets', slug: 'sanitary-sets', parentId: sanitary.id, order: 0 },
    { nameAr: 'خلاطات وشاور',nameEn: 'Mixers',       slug: 'mixers',       parentId: sanitary.id,  order: 1 },
    { nameAr: 'أحواض',       nameEn: 'Sinks',        slug: 'sinks',        parentId: sanitary.id,  order: 2 },
  ]

  for (const cat of subcats) {
    await prisma.category.upsert({ where: { slug: cat.slug }, update: {}, create: cat })
  }
  console.log('✅ Categories seeded')

  // ── Brands ─────────────────────────────────────────────────────────────────
  const brands = [
    { name: 'LG',      slug: 'lg',      email: 'lg@example.com' },
    { name: 'Samsung', slug: 'samsung', email: 'samsung@example.com' },
    { name: 'Hisense', slug: 'hisense', email: 'hisense@example.com' },
    { name: 'Carrier', slug: 'carrier', email: 'carrier@example.com' },
    { name: 'Grohe',   slug: 'grohe',   email: 'grohe@example.com' },
  ]
  for (const brand of brands) {
    await prisma.brand.upsert({ where: { slug: brand.slug }, update: {}, create: brand })
  }
  console.log('✅ Brands seeded')

  // ── Default Settings ────────────────────────────────────────────────────────
  await prisma.settings.upsert({
    where:  { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton',
      data: {
        general: {
          name: 'Musc Store', description: 'متجر متكامل للأجهزة والأدوات الصحية',
          currency: 'EGP', language: 'ar', timezone: 'Africa/Cairo',
          email: 'info@musc-store.com', phone: '01000000000',
        },
        shipping: {
          defaultCost: 50, freeShippingMin: 2000, defaultDeliveryTime: '2-3 أيام عمل',
          zones: [
            { name: 'القاهرة والجيزة',    regions: ['القاهرة', 'الجيزة'],           cost: 50,  deliveryTime: '1-2 يوم' },
            { name: 'الوجه البحري',        regions: ['الإسكندرية', 'المنصورة'],     cost: 80,  deliveryTime: '2-3 أيام' },
            { name: 'الوجه القبلي',        regions: ['أسيوط', 'الأقصر', 'أسوان'], cost: 100, deliveryTime: '3-5 أيام' },
          ]
        },
        payment: { cash: true, card: false, wallet: false, instalment: false },
        email:   { smtpHost: '', smtpPort: 587, smtpUser: '', smtpPass: '', fromName: 'Musc Store', fromAddress: 'noreply@musc-store.com' },
        seo:     { metaTitle: 'Musc Store', metaDesc: 'أفضل أسعار الأجهزة المنزلية' },
        maintenance: { enabled: false, message: 'الموقع تحت الصيانة', allowedIPs: [] },
      }
    }
  })
  console.log('✅ Settings seeded')

  console.log('\n🎉 Seed completed!')
  console.log('   Login: super@musc-store.com / SuperAdmin@123')
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
