/**
 * Short display form for SpeedyGo public references.
 * Keeps the full value available via title/copy; UI shows #suffix.
 */
export function formatPublicReference(
  ref: string | null | undefined,
  fallback = '—',
): string {
  if (!ref) return fallback
  const trimmed = ref.trim()
  if (!trimmed) return fallback
  if (trimmed.startsWith('#')) return trimmed
  const withoutOrderPrefix = trimmed.replace(/^sgo_/i, '')
  if (withoutOrderPrefix !== trimmed) return `#${withoutOrderPrefix}`
  const withoutTicketPrefix = trimmed.replace(/^sgt_/i, '')
  if (withoutTicketPrefix !== trimmed) return `#${withoutTicketPrefix}`
  if (/^[0-9a-f-]{20,}$/i.test(trimmed)) return `#${trimmed.slice(0, 8)}`
  return trimmed.length > 18 ? `#${trimmed.slice(0, 14)}…` : trimmed
}

/** Short `SG-000123` order reference, or the compact legacy form when absent. */
export function orderDisplayReference(order: {
  orderReference?: string | null
  publicReference: string
}): string {
  return order.orderReference?.trim() || formatPublicReference(order.publicReference)
}

/** Value to copy for an order: the short reference, else the full legacy one. */
export function orderCopyReference(order: {
  orderReference?: string | null
  publicReference: string
}): string {
  return order.orderReference?.trim() || order.publicReference
}
