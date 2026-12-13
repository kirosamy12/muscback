const SHIPPING_ZONES = [
  { govs: ['القاهرة', 'الجيزة'],                                      cost: 50,  freeMin: 2000 },
  { govs: ['الإسكندرية', 'المنصورة', 'طنطا', 'الدقهلية',
            'الشرقية', 'المنوفية', 'البحيرة', 'كفر الشيخ'],           cost: 80,  freeMin: 2500 },
  { govs: ['أسيوط', 'الأقصر', 'أسوان', 'سوهاج', 'قنا',
            'المنيا', 'الفيوم', 'بني سويف'],                          cost: 100, freeMin: 3000 },
  { govs: ['بورسعيد', 'السويس', 'الإسماعيلية'],                       cost: 90,  freeMin: 2500 },
]

const DEFAULT = { cost: 80, freeMin: 2000 }

export function calculateShipping(subtotal: number, gov?: string | null): number {
  if (!gov) return DEFAULT.cost
  const zone = SHIPPING_ZONES.find(z => z.govs.includes(gov)) ?? DEFAULT
  return subtotal >= zone.freeMin ? 0 : zone.cost
}

export const GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'المنصورة', 'طنطا',
  'الدقهلية', 'الشرقية', 'المنوفية', 'البحيرة', 'كفر الشيخ',
  'أسيوط', 'الأقصر', 'أسوان', 'سوهاج', 'قنا',
  'المنيا', 'الفيوم', 'بني سويف',
  'بورسعيد', 'السويس', 'الإسماعيلية',
]
