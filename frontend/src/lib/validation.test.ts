import { describe, expect, it } from 'vitest'
import { checkPhotos, normalizePhone, PHONE_RE, safeNext, validateAuth, validateItem } from './validation'

const validUser = { name: 'Jana Kupujuca', email: 'jana@example.com', password: 'password123', city: 'Košice', country: 'Slovensko' }

describe('validateAuth', () => {
  it('accepts valid registration', () => {
    expect(validateAuth('register', validUser)).toEqual({})
  })
  it('checks the same limits as the backend', () => {
    const errors = validateAuth('register', { name: 'Jan', email: 'nope', password: 'short', city: 'K', country: '' })
    expect(Object.keys(errors).sort()).toEqual(['city', 'country', 'email', 'name', 'password'])
  })
  it('only checks e-mail and password on login', () => {
    expect(validateAuth('login', { ...validUser, name: '', city: '' })).toEqual({})
  })
})

describe('safeNext', () => {
  it('allows internal paths only', () => {
    expect(safeNext('/objednavka/123')).toBe('/objednavka/123')
    expect(safeNext('https://evil.example')).toBe('/')
    expect(safeNext('//evil.example')).toBe('/')
    expect(safeNext(null)).toBe('/')
  })
})

describe('validateItem', () => {
  const valid = { title: 'Trek Marlin 5', description: 'Dobrý stav, kotúčové brzdy, 29-palcové kolesá.', price: '420', category: 'sport' as const, weight: '1_to_5kg' as const }

  it('accepts a valid item and a decimal comma', () => {
    expect(validateItem(valid)).toEqual({})
    expect(validateItem({ ...valid, price: '19,90' })).toEqual({})
  })
  it('rejects too long title, short description and bad price', () => {
    const errors = validateItem({ ...valid, title: 'x'.repeat(31), description: 'krátky', price: '0' })
    expect(Object.keys(errors).sort()).toEqual(['description', 'price', 'title'])
  })
  it('rejects price over 100 000', () => {
    expect(validateItem({ ...valid, price: '100001' }).price).toBeDefined()
  })
})

describe('checkPhotos', () => {
  const file = (name: string, type: string, size = 1000) => new File([new Uint8Array(size)], name, { type })

  it('accepts jpg, png and webp', () => {
    expect(checkPhotos([file('a.jpg', 'image/jpeg'), file('b.webp', 'image/webp')], 0)).toBeNull()
  })
  it('rejects more than five photos in total', () => {
    expect(checkPhotos([file('a.jpg', 'image/jpeg'), file('b.jpg', 'image/jpeg')], 4)).toMatch(/Najviac 5/)
  })
  it('rejects other formats and files over 5 MB', () => {
    expect(checkPhotos([file('a.gif', 'image/gif')], 0)).toMatch(/a.gif/)
    expect(checkPhotos([file('big.png', 'image/png', 5 * 1024 * 1024 + 1)], 0)).toMatch(/5 MB/)
  })
})

describe('phone', () => {
  it('removes spaces before validation', () => {
    expect(normalizePhone('+421 900 123 456')).toBe('+421900123456')
    expect(PHONE_RE.test(normalizePhone('+421 900 123 456'))).toBe(true)
    expect(PHONE_RE.test('call me')).toBe(false)
  })
})
