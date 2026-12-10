import { describe, expect, it, vi } from 'vitest'
import { showZoneImage } from './zone-label'

describe('zone lettering picture', () => {
  it('replaces the text sign with the picture at its screen height and reports when it is loaded', () => {
    const label = document.createElement('span')
    label.textContent = 'Takamanda'
    label.style.backgroundColor = '#FFFFFA'
    const loaded = vi.fn()
    showZoneImage(label, 'https://example.org/takamanda.png', 44, loaded)
    const picture = label.querySelector('img')!
    expect(label).toHaveClass('map-zone-label--image')
    expect(label.style.backgroundColor).toBe('transparent')
    expect(picture).toHaveAttribute('src', 'https://example.org/takamanda.png')
    expect(picture).toHaveAttribute('alt', 'Takamanda')
    expect(picture.style.height).toBe('44px')
    picture.dispatchEvent(new Event('load'))
    expect(loaded).toHaveBeenCalledOnce()
  })

  it('uses the default height when the zone has none', () => {
    const label = document.createElement('span')
    showZoneImage(label, 'https://example.org/aquarium.png', undefined, () => {})
    expect(label.querySelector('img')!.style.height).toBe('32px')
  })
})
