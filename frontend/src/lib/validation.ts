// Klientská validácia – rovnaké pravidlá ako Pydantic schémy v backende,
// aby používateľ videl chybu hneď a nie až po odoslaní.
import type { ItemCategory, ItemWeight } from '../api/types'

/* ---------- Registrácia / prihlásenie (app/schemas/user.py) ---------- */
export type AuthMode = 'login' | 'register'
export interface AuthValues { name: string; email: string; password: string; city: string; country: string }
export type AuthErrors = Partial<Record<keyof AuthValues, string>>

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateAuth(mode: AuthMode, v: AuthValues): AuthErrors {
  const errors: AuthErrors = {}
  if (!EMAIL_RE.test(v.email.trim())) errors.email = 'Zadaj platný e-mail.'
  if (v.password.length < 8) errors.password = 'Heslo musí mať aspoň 8 znakov.'
  if (mode === 'register') {
    const name = v.name.trim()
    if (name.length < 5 || name.length > 30) errors.name = 'Meno musí mať 5 až 30 znakov.'
    if (v.city.trim().length < 2) errors.city = 'Zadaj mesto.'
    if (v.country.trim().length < 2) errors.country = 'Zadaj krajinu.'
  }
  return errors
}

// Návrat po prihlásení iba na internú cestu (ochrana pred open redirect).
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
}

/* ---------- Inzerát (app/schemas/item.py, endpoints/items.py) ---------- */
export const MAX_PHOTOS = 5
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export interface ItemValues {
  title: string
  description: string
  price: string
  category: ItemCategory
  weight: ItemWeight
}
export type ItemErrors = Partial<Record<keyof ItemValues | 'photos', string>>

export function parsePrice(value: string): number {
  return Number(value.trim().replace(',', '.'))
}

export function validateItem(v: ItemValues): ItemErrors {
  const errors: ItemErrors = {}
  const title = v.title.trim()
  const description = v.description.trim()
  const price = parsePrice(v.price)
  if (!title) errors.title = 'Zadaj názov.'
  else if (title.length > 30) errors.title = 'Názov môže mať najviac 30 znakov.'
  if (description.length < 30) errors.description = 'Popis musí mať aspoň 30 znakov.'
  else if (description.length > 2000) errors.description = 'Popis môže mať najviac 2000 znakov.'
  if (!v.price.trim() || !Number.isFinite(price) || price <= 0) errors.price = 'Zadaj cenu väčšiu ako 0.'
  else if (price > 100_000) errors.price = 'Cena môže byť najviac 100 000 €.'
  return errors
}

export function checkPhotos(files: File[], alreadyCount: number): string | null {
  if (alreadyCount + files.length > MAX_PHOTOS) return `Najviac ${MAX_PHOTOS} fotiek.`
  const wrongType = files.find(f => !PHOTO_TYPES.includes(f.type))
  if (wrongType) return `${wrongType.name}: povolené sú iba JPG, PNG a WebP.`
  const tooBig = files.find(f => f.size > MAX_PHOTO_BYTES)
  if (tooBig) return `${tooBig.name}: fotka môže mať najviac 5 MB.`
  return null
}

/* ---------- Doručenie (app/schemas/delivery.py) ---------- */
export const PHONE_RE = /^\+?[0-9]{9,15}$/

export function normalizePhone(value: string): string {
  return value.replace(/[\s()-]/g, '')
}
