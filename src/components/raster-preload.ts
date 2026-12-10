import type { MapRaster } from '../data/map-repository'

/** Maps up to this many tiles (all levels) are loaded completely in the background. */
export const RASTER_PRELOAD_MAX_TILES = 400

/**
 * Every tile of a published raster, coarse levels first, the same URLs Leaflet requests (also with
 * the retina offset, which only shifts the level numbering). Level z (0 … zoomOffset) is the map
 * scaled by 2^(z − zoomOffset), cut into tileSize squares, as the publishing function writes it.
 */
export function rasterTileUrls(raster: Pick<MapRaster, 'tileUrl' | 'tileSize' | 'minNativeZoom' | 'maxNativeZoom' | 'zoomOffset'>, width: number, height: number): string[] {
  const urls: string[] = []
  for (let native = raster.minNativeZoom; native <= raster.maxNativeZoom; native++) {
    const z = native + raster.zoomOffset
    const scale = 2 ** native
    const columns = Math.ceil(Math.ceil(width * scale) / raster.tileSize)
    const rows = Math.ceil(Math.ceil(height * scale) / raster.tileSize)
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) urls.push(raster.tileUrl.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)))
    }
  }
  return urls
}

/**
 * Loads pictures into the browser cache a few at a time (tiles are cached as immutable, so the map
 * later shows them at once, also offline). Failed pictures are skipped. Stops when `signal` aborts.
 */
export async function preloadImages(urls: readonly string[], signal: AbortSignal, concurrency = 4, load: (url: string) => Promise<void> = loadImage): Promise<number> {
  let next = 0
  let loaded = 0
  const worker = async () => {
    while (!signal.aborted && next < urls.length) {
      const url = urls[next++]!
      try { await load(url); loaded++ } catch { /* A missing tile only means that part is fetched on demand. */ }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker))
  return loaded
}

function loadImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve()
    image.onerror = () => reject(new Error(`Tile failed: ${url}`))
    image.src = url
  })
}

/** Whether the visitor asked the browser to save data (no background downloads then). */
export function savesData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return Boolean(connection?.saveData)
}
