import { describe, expect, it, vi } from 'vitest'
import { showZoneImage, zoneImageOutlineFilter } from './zone-label'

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

  it('draws an outline along the picture only when a width is set', () => {
    const plain = document.createElement('span')
    showZoneImage(plain, 'https://example.org/samburu.png', 32, () => {}, { imageOutlineWidth: 0, imageOutlineColor: '#000000' })
    expect(plain.querySelector('img')!.style.filter).toBe('')

    const outlined = document.createElement('span')
    showZoneImage(outlined, 'https://example.org/samburu.png', 32, () => {}, { imageOutlineWidth: 2, imageOutlineColor: '#123456' })
    const filter = outlined.querySelector('img')!.style.filter
    expect(filter.match(/drop-shadow/g)).toHaveLength(4)
    expect(filter).toContain('2px')
  })
})

describe('zoneImageOutlineFilter', () => {
  it('uses white when no colour is set and nothing without a width', () => {
    expect(zoneImageOutlineFilter({})).toBe('')
    expect(zoneImageOutlineFilter({ imageOutlineWidth: 1.5 })).toBe('drop-shadow(1.5px 0 0 #FFFFFF) drop-shadow(-1.5px 0 0 #FFFFFF) drop-shadow(0 1.5px 0 #FFFFFF) drop-shadow(0 -1.5px 0 #FFFFFF)')
  })
})
