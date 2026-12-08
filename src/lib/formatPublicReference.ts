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
