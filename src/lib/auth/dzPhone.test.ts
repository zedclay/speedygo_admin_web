import { describe, expect, it } from 'vitest'
import {
  extractDzLocalNine,
  isValidDzLocalNine,
  normalizeDzPhoneToE164,
  sanitizeDzLocalInput,
} from './dzPhone'

describe('extractDzLocalNine', () => {
  it('keeps a 9-digit local number', () => {
    expect(extractDzLocalNine('550123456')).toBe('550123456')
  })

  it('strips leading 0 from national form', () => {
    expect(extractDzLocalNine('0550123456')).toBe('550123456')
  })

  it('strips +213 / 213 international prefixes', () => {
    expect(extractDzLocalNine('+213550123456')).toBe('550123456')
    expect(extractDzLocalNine('213550123456')).toBe('550123456')
    expect(extractDzLocalNine('+213 550 12 34 56')).toBe('550123456')
  })

  it('normalizes spaced and dashed pastes', () => {
    expect(extractDzLocalNine('0550-12-34-56')).toBe('550123456')
    expect(extractDzLocalNine('550 12 34 56')).toBe('550123456')
  })
})

describe('sanitizeDzLocalInput', () => {
  it('clamps to nine digits after paste normalization', () => {
    expect(sanitizeDzLocalInput('+213550123456789')).toBe('550123456')
    expect(sanitizeDzLocalInput('055012345678')).toBe('550123456')
  })
})

describe('isValidDzLocalNine / normalizeDzPhoneToE164', () => {
  it('accepts valid nine digits as E.164', () => {
    expect(isValidDzLocalNine('550123456')).toBe(true)
    expect(normalizeDzPhoneToE164('0550123456')).toBe('+213550123456')
    expect(normalizeDzPhoneToE164('+213 550 12 34 56')).toBe('+213550123456')
  })

  it('rejects incomplete locals', () => {
    expect(isValidDzLocalNine('55012345')).toBe(false)
    expect(() => normalizeDzPhoneToE164('550')).toThrow()
  })
})
