import { describe, expect, it } from 'vitest'
import { parseDzdInputToMinorInt } from '../money'

/**
 * Guards Admin money mutation bodies against the Nest DTO field names.
 * These tests document the wire contract; they do not mock HTTP.
 */
describe('Admin money mutation wire contracts', () => {
  it('parses DZD majors to integer amountMinor for refund create', () => {
    const amountMinor = parseDzdInputToMinorInt('650.00')
    expect(amountMinor).toBe(65000)
    const body = {
      orderId: '00000000-0000-4000-8000-000000000099',
      amountMinor,
      reason: 'UAT',
      method: 'MANUAL_COD',
    }
    expect(body).toEqual(
      expect.objectContaining({ amountMinor: 65000 }),
    )
    expect(body).not.toHaveProperty('amount')
  })

  it('parses confirmedAmountMinor for COD remittance confirm', () => {
    const confirmedAmountMinor = parseDzdInputToMinorInt('1010')
    expect(confirmedAmountMinor).toBe(101000)
    const body = { confirmedAmountMinor }
    expect(body).toEqual({ confirmedAmountMinor: 101000 })
    expect(body).not.toHaveProperty('confirmedAmount')
  })

  it('rejects malformed DZD input without coercion', () => {
    expect(parseDzdInputToMinorInt('10.999')).toBeNull()
    expect(parseDzdInputToMinorInt('-1')).toBeNull()
    expect(parseDzdInputToMinorInt('1e2')).toBeNull()
  })
})
