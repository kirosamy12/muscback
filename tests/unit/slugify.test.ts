import { describe, it, expect } from 'vitest'
import { slugify, ensureUniqueSlug } from '../../src/utils/slugify'

describe('Slugify', () => {
  it('converts Arabic text to slug', () => {
    expect(slugify('تلفزيون LG')).toBe('تلفزيون-lg')
  })

  it('converts English text to slug', () => {
    expect(slugify('LG OLED TV')).toBe('lg-oled-tv')
  })

  it('handles mixed Arabic + English', () => {
    const result = slugify('غسالة Samsung 500')
    expect(result).toContain('غسالة')
    expect(result).toContain('samsung')
    expect(result).toContain('500')
  })

  it('removes special characters', () => {
    expect(slugify('منتج! @#$%')).not.toContain('!')
    expect(slugify('منتج! @#$%')).not.toContain('@')
  })

  it('collapses multiple spaces into single hyphen', () => {
    expect(slugify('تلفزيون   LG')).toBe('تلفزيون-lg')
    // multiple hyphens also get collapsed
    expect(slugify('تلفزيون---LG')).toBe('تلفزيون-lg')
  })

  it('trims leading/trailing hyphens', () => {
    const result = slugify('  تلفزيون  ')
    expect(result).not.toMatch(/^-/)
    expect(result).not.toMatch(/-$/)
  })

  it('returns fallback for empty string', () => {
    const result = slugify('')
    expect(result).toMatch(/^item-\d+$/)
  })

  it('returns fallback for special chars only', () => {
    const result = slugify('!@#$%^&*()')
    expect(result).toMatch(/^item-\d+$/)
  })

  it('ensureUniqueSlug appends suffix', () => {
    const result = ensureUniqueSlug('تلفزيون LG', 2)
    expect(result).toContain('-2')
  })
})
