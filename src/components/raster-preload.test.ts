import { describe, expect, it, vi } from 'vitest'
import { preloadImages, rasterTileUrls } from './raster-preload'

const raster = { tileUrl: 'https://cdn.example/t/{z}/{x}/{y}.webp', tileSize: 512 as const, minNativeZoom: -4, maxNativeZoom: 0 as const, zoomOffset: 4 }

describe('raster tile list', () => {
  it('lists every tile of every level, coarse levels first, as the publishing function cuts them', () => {
    // Osnabrück: 8000 × 4778 px → levels 500 × 299 … 8000 × 4778.
    const urls = rasterTileUrls(raster, 8000, 4778)
    expect(urls[0]).toBe('https://cdn.example/t/0/0/0.webp')
    const count = (z: number) => urls.filter((url) => url.includes(`/t/${z}/`)).length
    expect([0, 1, 2, 3, 4].map(count)).toEqual([1, 2 * 2, 4 * 3, 8 * 5, 16 * 10])
    expect(urls.length).toBe(1 + 4 + 12 + 40 + 160)
    expect(urls.at(-1)).toBe('https://cdn.example/t/4/15/9.webp')
  })
})

describe('background preloading', () => {
  it('loads all pictures a few at a time and skips failures', async () => {
    let running = 0, peak = 0
    const load = vi.fn(async (url: string) => {
      running++; peak = Math.max(peak, running)
      await new Promise((resolve) => setTimeout(resolve, 1))
      running--
      if (url.endsWith('bad')) throw new Error('lost')
    })
    const loaded = await preloadImages(['a', 'b', 'bad', 'c', 'd', 'e'], new AbortController().signal, 2, load)
    expect(load).toHaveBeenCalledTimes(6)
    expect(loaded).toBe(5)
    expect(peak).toBe(2)
  })

  it('stops when the map goes away', async () => {
    const controller = new AbortController()
    const load = vi.fn(async () => { controller.abort() })
    await preloadImages(['a', 'b', 'c', 'd'], controller.signal, 1, load)
    expect(load).toHaveBeenCalledTimes(1)
  })
})
