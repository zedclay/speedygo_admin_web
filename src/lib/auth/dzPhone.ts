/** Algerian mobile local form: 9 digits without leading 0 (e.g. 550123456). */

const DZ_CC = '213'

/**
 * Extract the 9-digit national mobile number from pasted local or international input.
 * Accepts: 550123456, 0550123456, +213550123456, 213550123456, and spaced variants.
 */
export function extractDzLocalNine(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''

  if (digits.startsWith(DZ_CC) && digits.length >= 12) {
    return digits.slice(3, 12)
  }
  if (digits.startsWith('0') && digits.length >= 10) {
    return digits.slice(1, 10)
  }
  return digits.length > 9 ? digits.slice(0, 9) : digits
}

/** Keep only digits and clamp to 9 for the controlled phone field. */
export function sanitizeDzLocalInput(raw: string): string {
  return extractDzLocalNine(raw).slice(0, 9)
}

export function isValidDzLocalNine(localNine: string): boolean {
  return /^\d{9}$/.test(localNine)
}

/** E.164 identifier for Auth OTP (PHONE channel). */
export function dzLocalNineToE164(localNine: string): string {
  if (!isValidDzLocalNine(localNine)) {
    throw new Error('Invalid DZ local phone')
  }
  return `+${DZ_CC}${localNine}`
}

export function normalizeDzPhoneToE164(raw: string): string {
  return dzLocalNineToE164(extractDzLocalNine(raw))
}
