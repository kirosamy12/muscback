import { z } from 'zod'

export const listProductsSchema = z.object({
  query: z.object({
    categorySlug: z.string().optional(),
    brandId:      z.string().optional(),
    search:       z.string().optional(),
    minPrice:     z.coerce.number().optional(),
    maxPrice:     z.coerce.number().optional(),
    page:         z.coerce.number().default(1),
    limit:        z.coerce.number().default(20),
    sort:         z.enum(['price', 'createdAt', 'soldCount', 'viewCount']).default('createdAt'),
    dir:          z.enum(['asc', 'desc']).default('desc'),
    discount:     z.string().optional(),  // 'true'
  })
})

export const createProductSchema = z.object({
  body: z.object({
    nameAr:         z.string().min(3).max(200),
    nameEn:         z.string().max(200).optional(),
    slug:           z.string().regex(/^[a-z0-9\u0621-\u064A-]+$/).optional(),
    description:    z.string().optional(),
    categoryId:     z.string().cuid('فئة غير صحيحة'),
    brandId:        z.string().cuid('براند غير صحيح'),
    price:          z.number().positive('السعر يجب أن يكون أكبر من صفر'),
    oldPrice:       z.number().positive().optional().nullable(),
    taxIncluded:    z.boolean().default(true),
    sku:            z.string().min(1).max(50),
    stock:          z.number().int().min(0),
    stockThreshold: z.number().int().min(0).default(5),
    trackStock:     z.boolean().default(true),
    weight:         z.number().positive().optional().nullable(),
    dimL:           z.number().positive().optional().nullable(),
    dimW:           z.number().positive().optional().nullable(),
    dimH:           z.number().positive().optional().nullable(),
    freeShipping:   z.boolean().default(false),
    deliveryTime:   z.string().max(50).optional(),
    metaTitle:      z.string().max(60).optional(),
    metaDesc:       z.string().max(160).optional(),
    status:         z.enum(['ACTIVE', 'HIDDEN', 'DRAFT']).default('DRAFT'),
    publishAt:      z.string().datetime().optional().nullable(),
    variantGroups:  z.array(z.object({
      name:   z.string().min(1).max(50),
      order:  z.number().int().min(0).default(0),
      values: z.array(z.object({
        label:         z.string().min(1).max(50),
        hex:           z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        priceOverride: z.number().positive().optional().nullable(),
        stock:         z.number().int().min(0).optional().nullable(),
        sku:           z.string().optional(),
        order:         z.number().int().min(0).default(0),
      })).min(1),
    })).optional().default([]),
  }).refine(d => !d.oldPrice || d.oldPrice > d.price, {
    message: 'السعر قبل الخصم يجب أن يكون أكبر من السعر الحالي',
    path: ['oldPrice'],
  })
})

export const updateProductSchema = z.object({
  body: z.object({
    nameAr:         z.string().min(3).max(200).optional(),
    nameEn:         z.string().max(200).optional(),
    slug:           z.string().optional(),
    description:    z.string().optional(),
    categoryId:     z.string().optional(),
    brandId:        z.string().optional(),
    price:          z.number().positive().optional(),
    oldPrice:       z.number().positive().optional().nullable(),
    taxIncluded:    z.boolean().optional(),
    sku:            z.string().optional(),
    stock:          z.number().int().min(0).optional(),
    stockThreshold: z.number().int().min(0).optional(),
    trackStock:     z.boolean().optional(),
    weight:         z.number().positive().optional().nullable(),
    dimL:           z.number().positive().optional().nullable(),
    dimW:           z.number().positive().optional().nullable(),
    dimH:           z.number().positive().optional().nullable(),
    freeShipping:   z.boolean().optional(),
    deliveryTime:   z.string().optional(),
    metaTitle:      z.string().max(60).optional(),
    metaDesc:       z.string().max(160).optional(),
    status:         z.enum(['ACTIVE', 'HIDDEN', 'DRAFT']).optional(),
    publishAt:      z.string().datetime().optional().nullable(),
  }).passthrough()   // يسمح بأي fields إضافية بدون رفض
})
