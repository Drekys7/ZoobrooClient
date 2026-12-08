import L from 'leaflet'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ZoneSettingsSchema, overlappingZoneLabels, pointsVisibleAt, showZones, zoneVisibleAt, zoomBreakpoints } from '../domain/zones'
import { observeZoomBands, zoomBand } from './zone-visibility'

const settings = ZoneSettingsSchema.parse({ threshold: 1.5, labels: [{ id: 'forest', title: 'Forest', position: { x: .5, y: .5 } }] })

function setup(breakpoints = [1.5]) {
  vi.useFakeTimers()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(() => callback(0), 16))
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
  const map = Object.assign(new L.FeatureGroup(), { getZoom: vi.fn(() => 0) })
  const rendered = vi.fn(() => 1)
  const change = vi.fn()
  const dispose = observeZoomBands(map as unknown as L.Map, breakpoints, () => 0, rendered, change)
  // The zones are shown at the reported scale; this mirrors what the map does with it.
  const zonesAt = () => change.mock.calls.map(([scale]) => showZones(settings, scale as number))
  return { map, rendered, change, zonesAt, dispose }
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('zoom ranges during navigation', () => {
  it('switches during pinch/flyTo in both directions without waiting for zoomend', () => {
    const f = setup()
    f.map.getZoom.mockReturnValue(Math.log2(1.4))
    f.map.fire('zoom')
    expect(f.zonesAt()).toEqual([true])
    f.map.getZoom.mockReturnValue(Math.log2(1.51))
    f.map.fire('zoom')
    expect(f.zonesAt()).toEqual([true, false])
    f.map.getZoom.mockReturnValue(Math.log2(1.4))
    f.map.fire('zoom')
    expect(f.zonesAt()).toEqual([true, false, true])
    f.dispose()
  })
  it('waits for the visible CSS zoom to cross a limit, not its target or zoomend', () => {
    const f = setup()
    f.map.fire('zoomanim', { zoom: 2 })
    f.rendered.mockReturnValue(1.4)
    vi.advanceTimersByTime(16)
    expect(f.zonesAt()).toEqual([true])
    f.rendered.mockReturnValue(1.6)
    vi.advanceTimersByTime(16)
    expect(f.zonesAt()).toEqual([true, false])
    expect(f.map.getZoom()).toBe(0) // Leaflet's logical zoom is still the old value.
    vi.advanceTimersByTime(96)
    expect(f.change).toHaveBeenCalledTimes(2)
    f.map.getZoom.mockReturnValue(2)
    f.map.fire('zoomend')
    expect(vi.getTimerCount()).toBe(0)
    f.dispose()
  })
  it('restores zones midway through a CSS zoom out', () => {
    const f = setup()
    f.map.getZoom.mockReturnValue(2)
    f.map.fire('zoom')
    f.map.fire('zoomanim', { zoom: 0 })
    f.rendered.mockReturnValue(1.4)
    vi.advanceTimersByTime(16)
    expect(f.zonesAt()).toEqual([true, false, true])
    f.dispose()
  })
  it('does not notify React on every zoom frame while no limit is crossed', () => {
    const f = setup()
    for (const scale of [1.01, 1.1, 1.2, 1.3, 1.4]) {
      f.map.getZoom.mockReturnValue(Math.log2(scale))
      f.map.fire('zoom')
    }
    expect(f.change).toHaveBeenCalledTimes(1)
    f.dispose()
  })
  it('reports every limit of zones and point categories', () => {
    const f = setup([1.2, 2])
    for (const scale of [1, 1.1, 1.3, 1.9, 2.1]) {
      f.map.getZoom.mockReturnValue(Math.log2(scale))
      f.map.fire('zoom')
    }
    expect(f.change.mock.calls.map(([scale]) => Number((scale as number).toFixed(2)))).toEqual([1, 1.3, 2.1])
    f.dispose()
  })
  it('cancels animation sampling and listeners when unmounted', () => {
    const f = setup()
    f.map.fire('zoomanim', { zoom: 2 })
    f.dispose()
    f.map.getZoom.mockReturnValue(2)
    f.map.fire('zoom')
    f.map.fire('zoomanim', { zoom: 2 })
    vi.advanceTimersByTime(100)
    expect(f.change).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('zoom ranges per zone and point category', () => {
  const ranged = ZoneSettingsSchema.parse({ threshold: 1.2, labels: [
    { id: 'world', title: 'Afrika', position: { x: .3, y: .3 } },
    { id: 'area', title: 'Kinderzoo', position: { x: .6, y: .6 }, hideAtZoom: 2, appearanceOverride: { backgroundColor: '#2F7D59' } },
  ] })
  it('hides each zone after its own limit and shows points from their own zoom', () => {
    const [world, area] = ranged.labels
    expect([zoneVisibleAt(ranged, world!, 1.3), zoneVisibleAt(ranged, area!, 1.3)]).toEqual([false, true])
    expect([pointsVisibleAt(ranged, undefined, 1.3), pointsVisibleAt(ranged, 2.5, 1.3)]).toEqual([true, false])
    expect(zoomBreakpoints(ranged, [2.5, undefined])).toEqual([1.2, 2, 2.5])
    expect(zoomBand([1.2, 2], 1.2)).toBe('el')
  })
  it('keeps older snapshots without zoom ranges on the shared switch', () => {
    const [forest] = settings.labels
    expect([zoneVisibleAt(settings, forest!, 1.5), zoneVisibleAt(settings, forest!, 1.6)]).toEqual([true, false])
    expect([pointsVisibleAt(settings, undefined, 1.5), pointsVisibleAt(settings, undefined, 1.6)]).toEqual([false, true])
  })
})

describe('zone labels that cover each other', () => {
  it('keeps the earlier zone and hides labels that would cover it', () => {
    const box = (id: string, left: number, top: number) => ({ id, left, top, right: left + 100, bottom: top + 20 })
    expect([...overlappingZoneLabels([box('takamanda', 0, 0), box('samburu', 50, 10), box('manitoba', 0, 30), box('angkor', 200, 0)])]).toEqual(['samburu'])
  })
})