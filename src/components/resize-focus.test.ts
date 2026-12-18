import L from 'leaflet'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MapSettingsSchema } from '../domain/models'
import { startFocusFlight, unconstrainedFitZoom, updateViewAfterResize, type PendingFocus } from './MapCanvas'

let map: L.Map
let container: HTMLDivElement
const bounds = L.latLngBounds([0, 0], [1000, 1000])
const settings = MapSettingsSchema.parse({})
const originalAny3d = Object.getOwnPropertyDescriptor(L.Browser, 'any3d')!

function setHeight(height: number) {
  for (const [key, value] of Object.entries({ clientWidth: 360, clientHeight: height, offsetWidth: 360, offsetHeight: height })) {
    Object.defineProperty(container, key, { value, configurable: true })
  }
  vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 360, height))
}

beforeEach(() => {
  Object.defineProperty(L.Browser, 'any3d', { ...originalAny3d, value: true })
  container = document.createElement('div')
  document.body.append(container)
  // Keyboard open: the page, and with it the map, is shorter.
  setHeight(420)
  map = L.map(container, { crs: L.CRS.Simple, zoomSnap: 0, minZoom: -10, maxZoom: 10, zoomControl: false, attributionControl: false, trackResize: false })
  map.fitBounds(bounds, { animate: false, padding: [14, 14] })
})

afterEach(() => {
  map.remove()
  container.remove()
  vi.restoreAllMocks()
  Object.defineProperty(L.Browser, 'any3d', originalAny3d)
})

describe('resize during a flight to a search result', () => {
  it('ends at the point instead of dropping the flight and showing the whole map', () => {
    const pending = { current: null as PendingFocus | null }
    const target = L.latLng(800, 150)
    const fit = unconstrainedFitZoom(map, bounds, [14, 14])
    // The flight has just started (no animation frame yet) when the keyboard closes.
    startFocusFlight(map, pending, bounds, target, target, fit + 2, { animate: true, duration: 0.55 })
    expect(pending.current?.scale).toBeCloseTo(4)
    setHeight(780)
    const newFit = updateViewAfterResize(map, bounds, 1000, 1000, settings, fit, pending.current)

    expect(map.getZoom()).toBeCloseTo(newFit + 2)
    expect(map.getSize().y).toBe(780)
    const centre = map.getCenter()
    expect(centre.lat).toBeCloseTo(target.lat, 0)
    expect(centre.lng).toBeCloseTo(target.lng, 0)
  })

  it('still keeps the whole map when nothing is flying', () => {
    const fit = unconstrainedFitZoom(map, bounds, [14, 14])
    setHeight(780)
    updateViewAfterResize(map, bounds, 1000, 1000, settings, fit, null)
    expect(map.getBounds().contains(bounds)).toBe(true)
    expect(map.getCenter().lat).toBeCloseTo(500, 0)
    expect(map.getCenter().lng).toBeCloseTo(500, 0)
  })
})
