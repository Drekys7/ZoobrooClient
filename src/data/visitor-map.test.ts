import { describe, expect, it } from 'vitest'
import { visitorStartPosition } from './visitor-map'

const item = (id: string, type: 'entrance' | 'animal', visible = true, x = .5) => ({ id, type, visible, position: { x, y: .8 } })

describe('visitorStartPosition', () => {
  it('uses the main entrance configured in the zoo profile', () => {
    const items = [item('side', 'entrance', true, .1), item('main', 'entrance', true, .9)]
    expect(visitorStartPosition({ items, profile: { name: 'Zoo', logo: null, mainEntranceItemId: 'main' } } as never)).toEqual({ x: .9, y: .8 })
  })

  it('falls back to the first visible entrance for snapshots without a profile', () => {
    const items = [item('hidden', 'entrance', false, .1), item('lion', 'animal'), item('gate', 'entrance', true, .3)]
    expect(visitorStartPosition({ items } as never)).toEqual({ x: .3, y: .8 })
  })

  it('has no position when the zoo has no entrance', () => {
    expect(visitorStartPosition({ items: [item('lion', 'animal')] } as never)).toBeNull()
  })
})
