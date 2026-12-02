import { describe, expect, it } from 'vitest'
import {
  doneSteps, formatDate, formatIban, formatPrice, initials, isValidIban, normalizeIban, pageNumbers, placeholderTone, pluralInzerat,
} from './format'

describe('formatPrice', () => {
  it('formats whole and decimal euros the Slovak way', () => {
    expect(formatPrice(420)).toBe('420 €')
    expect(formatPrice(19.9)).toBe('19,9 €')
    expect(formatPrice(1250)).toBe('1 250 €')
  })
  it('always shows cents when exact', () => {
    expect(formatPrice(3.9, true)).toBe('3,90 €')
    expect(formatPrice(420, true)).toBe('420,00 €')
  })
})

describe('formatDate', () => {
  it('turns ISO date into Slovak format', () => {
    expect(formatDate('2026-11-28')).toBe('28. 11. 2026')
    expect(formatDate('2026-01-05T10:00:00')).toBe('5. 1. 2026')
  })
  it('shows a dash for missing dates', () => {
    expect(formatDate(null)).toBe('—')
  })
})

describe('initials', () => {
  it('uses first letters of up to two words', () => {
    expect(initials('Peter Predajca')).toBe('PP')
    expect(initials('jana')).toBe('J')
    expect(initials('  ')).toBe('?')
  })
})

describe('IBAN', () => {
  it('normalizes spaces and case', () => {
    expect(normalizeIban('sk89 7500 0000 0000 1234 5671')).toBe('SK8975000000000012345671')
  })
  it('validates like the backend regex', () => {
    expect(isValidIban('SK8975000000000012345671')).toBe(true)
    expect(isValidIban('SK89')).toBe(false)
    expect(isValidIban('8975000000000012345671SK')).toBe(false)
  })
  it('groups by four characters for display', () => {
    expect(formatIban('SK8975000000000012345671')).toBe('SK89 7500 0000 0000 1234 5671')
  })
})

describe('pageNumbers', () => {
  it('lists all pages when there are few', () => {
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3])
  })
  it('collapses long ranges with ellipsis', () => {
    expect(pageNumbers(1, 13)).toEqual([1, 2, '…', 13])
    expect(pageNumbers(6, 13)).toEqual([1, '…', 5, 6, 7, '…', 13])
    expect(pageNumbers(13, 13)).toEqual([1, '…', 12, 13])
  })
})

describe('pluralInzerat', () => {
  it('uses Slovak plural forms', () => {
    expect(pluralInzerat(1)).toBe('inzerát')
    expect(pluralInzerat(3)).toBe('inzeráty')
    expect(pluralInzerat(0)).toBe('inzerátov')
    expect(pluralInzerat(128)).toBe('inzerátov')
  })
})

describe('doneSteps', () => {
  it('maps delivery status to finished tracker steps', () => {
    expect(doneSteps('draft')).toBe(0)
    expect(doneSteps('pending')).toBe(1)
    expect(doneSteps('in_transit')).toBe(2)
    expect(doneSteps('ready_for_pickup')).toBe(3)
    expect(doneSteps('delivered')).toBe(4)
    expect(doneSteps('returned')).toBe(1)
  })
})

describe('placeholderTone', () => {
  it('is stable for the same seed', () => {
    expect(placeholderTone('abc')).toBe(placeholderTone('abc'))
  })
})
