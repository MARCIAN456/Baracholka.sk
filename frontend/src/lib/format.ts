import type { DeliveryStatus, ItemCategory, ItemStatus, ItemWeight, PayoutStatus } from '../api/types'

const priceFormatter = new Intl.NumberFormat('sk-SK', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const exactFormatter = new Intl.NumberFormat('sk-SK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// 420 → "420 €", 19.9 → "19,9 €"; exact=true → "420,00 €"
export function formatPrice(value: number, exact = false): string {
  const formatted = (exact ? exactFormatter : priceFormatter).format(value).replace(/ /g, ' ')
  return `${formatted} €`
}

// "2026-11-28" → "28. 11. 2026"
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return value
  return `${d}. ${m}. ${y}`
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map(p => p[0].toUpperCase()).join('') || '?'
}

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  electronics: 'Elektronika',
  home: 'Domácnosť',
  fashion: 'Móda',
  sport: 'Šport',
  other: 'Ostatné',
}
export const CATEGORIES = Object.keys(CATEGORY_LABELS) as ItemCategory[]

export const WEIGHT_LABELS: Record<ItemWeight, string> = {
  under_1kg: 'Do 1 kg',
  '1_to_5kg': '1 – 5 kg',
  '5_to_15kg': '5 – 15 kg',
  '15_to_30kg': '15 – 30 kg',
}
export const WEIGHTS = Object.keys(WEIGHT_LABELS) as ItemWeight[]

export type BadgeTone = 'green' | 'coral' | 'sage' | 'neutral' | 'dark'

export const ITEM_STATUS: Record<ItemStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Čaká na schválenie', tone: 'neutral' },
  accepted: { label: 'Schválený', tone: 'green' },
  rejected: { label: 'Zamietnutý', tone: 'coral' },
}

export const DELIVERY_STATUS: Record<DeliveryStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: 'Čaká na platbu', tone: 'neutral' },
  pending: { label: 'Zaplatené', tone: 'green' },
  in_transit: { label: 'V preprave', tone: 'sage' },
  ready_for_pickup: { label: 'Pripravené na výdaj', tone: 'dark' },
  delivered: { label: 'Doručené', tone: 'green' },
  returned: { label: 'Vrátené', tone: 'coral' },
}

export const PAYOUT_STATUS: Record<PayoutStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Čaká', tone: 'neutral' },
  paid: { label: 'Vyplatené', tone: 'green' },
  rejected: { label: 'Zamietnuté', tone: 'coral' },
  failed: { label: 'Zlyhalo', tone: 'coral' },
}

// Normalizácia a kontrola IBAN rovnako ako v backende (app/schemas/user.py).
export function normalizeIban(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase()
}
export function isValidIban(value: string): boolean {
  return /^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(value) && value.length <= 34
}
export function formatIban(value: string): string {
  return normalizeIban(value).replace(/(.{4})/g, '$1 ').trim()
}

export function pluralInzerat(n: number): string {
  if (n === 1) return 'inzerát'
  if (n >= 2 && n <= 4) return 'inzeráty'
  return 'inzerátov'
}

// Čísla strán pre stránkovanie: 1 … 4 5 6 … 13
export function pageNumbers(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const result: (number | '…')[] = [1]
  const start = Math.max(2, page - 1)
  const end = Math.min(pages - 1, page + 1)
  if (start > 2) result.push('…')
  for (let p = start; p <= end; p++) result.push(p)
  if (end < pages - 1) result.push('…')
  result.push(pages)
  return result
}

// Rovnaký inzerát dostane vždy rovnakú farbu zástupného obrázka.
export const PLACEHOLDER_TONES = ['greenSoft', 'cream', 'coralSoft'] as const
export function placeholderTone(seed: string): (typeof PLACEHOLDER_TONES)[number] {
  let sum = 0
  for (const ch of seed) sum += ch.charCodeAt(0)
  return PLACEHOLDER_TONES[sum % PLACEHOLDER_TONES.length]
}

// Koľko krokov trackera (Zaplatené → V preprave → Na výdaj → Doručené) je hotových.
export function doneSteps(status: DeliveryStatus): number {
  switch (status) {
    case 'draft': return 0
    case 'pending': return 1
    case 'in_transit': return 2
    case 'ready_for_pickup': return 3
    case 'delivered': return 4
    case 'returned': return 1
  }
}
