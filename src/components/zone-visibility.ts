import type { Map as LeafletMap } from 'leaflet'

/** Which side of every breakpoint a zoom scale is on; equal counts as its own side. */
export function zoomBand(breakpoints: readonly number[], scale: number): string {
  return breakpoints.map(point => scale < point ? 'l' : scale > point ? 'g' : 'e').join('')
}

/**
 * Reports the zoom scale (1 = whole map) whenever it crosses one of the
 * breakpoints, where a zone or a point category appears or disappears.
 * Pinch/flyTo emit continuous zoom events; CSS wheel/button zooms only emit
 * their target, so sample the rendered background during that transition.
 */
export function observeZoomBands(
  map: Pick<LeafletMap, 'on' | 'off' | 'getZoom'>,
  breakpoints: readonly number[],
  getFitZoom: () => number,
  getRenderedScale: () => number | undefined,
  onChange: (scale: number) => void,
) {
  let band: string | undefined
  let frame = 0
  let animating = false
  const publish = (scale: number) => {
    const next = zoomBand(breakpoints, scale)
    if (next === band) return
    band = next
    onChange(scale)
  }
  const sync = () => {
    if (!animating) publish(2 ** (map.getZoom() - getFitZoom()))
  }
  const sample = () => {
    const scale = getRenderedScale()
    if (scale !== undefined && Number.isFinite(scale) && scale > 0) publish(scale)
    frame = requestAnimationFrame(sample)
  }
  const animate = () => {
    if (animating) return
    animating = true
    frame = requestAnimationFrame(sample)
  }
  const finish = () => {
    animating = false
    cancelAnimationFrame(frame)
    sync()
  }
  sync()
  map.on('zoom resize', sync)
  map.on('zoomanim', animate)
  map.on('zoomend', finish)
  return () => {
    cancelAnimationFrame(frame)
    map.off('zoom resize', sync)
    map.off('zoomanim', animate)
    map.off('zoomend', finish)
  }
}
