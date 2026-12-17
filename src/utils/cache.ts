import { redis, connectRedis } from '../config/redis'
import crypto from 'crypto'

export const CACHE_TTL = {
  PRODUCTS_LIST:   5 * 60,
  PRODUCT_DETAIL:  10 * 60,
  CATEGORIES:      30 * 60,
  BANNERS:         10 * 60,
  SETTINGS_PUBLIC: 60 * 60,
  ANALYTICS:       5 * 60,
  ADMIN_OVERVIEW:  2 * 60,
}

async function getRedis() {
  await connectRedis()
  return redis
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const r = await getRedis()
    const value = await r.get(key)
    return value ? JSON.parse(value) : null
  } catch {
    return null
  }
}

export async function cacheSet(key: string, value: any, ttl: number): Promise<void> {
  try {
    const r = await getRedis()
    await r.setEx(key, ttl, JSON.stringify(value))
  } catch (err) {
    console.error('Cache set error:', err)
  }
}

export async function cacheDel(pattern: string): Promise<void> {
  try {
    const r = await getRedis()
    let cursor = 0
    do {
      const result = await r.scan(cursor, { MATCH: pattern, COUNT: 100 })
      cursor = result.cursor
      if (result.keys.length > 0) {
        await r.del(result.keys)
      }
    } while (cursor !== 0)
  } catch (err) {
    console.error('Cache del error:', err)
  }
}

function hashParams(params: object): string {
  return crypto
    .createHash('md5')
    .update(JSON.stringify(params))
    .digest('hex')
    .slice(0, 8)
}

export const CacheKeys = {
  productsList:   (p: object)  => `products:list:${hashParams(p)}`,
  productDetail:  (slug: string) => `products:detail:${slug}`,
  categories:     ()             => 'categories:tree',
  banners:        (pos: string)  => `banners:${pos}`,
  settingsPublic: ()             => 'settings:public',
  adminOverview:  (id: string)   => `admin:overview:${id}`,
  analytics:      (p: object)    => `analytics:${hashParams(p)}`,
}

export const CacheInvalidators = {
  products:   () => Promise.all([cacheDel('products:list:*'), cacheDel('products:detail:*')]),
  categories: () => cacheDel('categories:*'),
  banners:    () => cacheDel('banners:*'),
  settings:   () => cacheDel('settings:*'),
  analytics:  () => cacheDel('analytics:*'),
}
