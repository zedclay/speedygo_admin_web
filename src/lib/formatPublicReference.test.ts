import { describe, expect, it } from 'vitest'
import { orderCopyReference, orderDisplayReference } from './formatPublicReference'

const legacy = 'sgo_01a286c762487789b8b90fcd2b1a7f38'

describe('order references', () => {
  it('shows and copies the short SG- reference when present', () => {
    const order = { orderReference: 'SG-000085', publicReference: legacy }
    expect(orderDisplayReference(order)).toBe('SG-000085')
    expect(orderCopyReference(order)).toBe('SG-000085')
  })

  it('falls back to the legacy reference for older backends', () => {
    expect(orderDisplayReference({ publicReference: legacy })).toBe(
      '#01a286c762487789b8b90fcd2b1a7f38',
    )
    expect(orderCopyReference({ orderReference: null, publicReference: legacy })).toBe(legacy)
  })
})
