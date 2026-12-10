import { DEFAULT_ZONE_IMAGE_HEIGHT, DEFAULT_ZONE_IMAGE_OUTLINE_COLOR } from '../domain/zones'

export type ZoneImageOutline = { imageOutlineWidth?: number; imageOutlineColor?: string }

/**
 * CSS filter that draws an outline along the shape of a transparent picture: four hard shadows,
 * each one offset over the result of the previous ones, widen the shape by `width` on every side.
 * Empty when no outline is set.
 */
export function zoneImageOutlineFilter({ imageOutlineWidth: width = 0, imageOutlineColor: color = DEFAULT_ZONE_IMAGE_OUTLINE_COLOR }: ZoneImageOutline): string {
  if (!(width > 0)) return ''
  return [`${width}px 0`, `-${width}px 0`, `0 ${width}px`, `0 -${width}px`].map((offset) => `drop-shadow(${offset} 0 ${color})`).join(' ')
}

/**
 * Shows a zone label as the zoo's own lettering: the picture at a fixed screen height instead of
 * the text sign. The zone name stays the picture's alternative text. `onLoad` runs once the
 * picture has its size (labels are measured to keep them from covering each other).
 * Kept identical in ZooBrooAdmin and ZoobrooClient.
 */
export function showZoneImage(label: HTMLElement, url: string, height: number | undefined, onLoad: () => void, outline: ZoneImageOutline = {}) {
  label.classList.add('map-zone-label--image')
  Object.assign(label.style, { backgroundColor: 'transparent', border: 'none', borderRadius: '0', padding: '0', maxWidth: 'none' })
  const image = document.createElement('img')
  image.alt = label.textContent ?? ''
  image.draggable = false
  image.decoding = 'async'
  image.style.height = `${height ?? DEFAULT_ZONE_IMAGE_HEIGHT}px`
  const filter = zoneImageOutlineFilter(outline)
  if (filter) image.style.filter = filter
  image.addEventListener('load', onLoad, { once: true })
  image.src = url
  label.replaceChildren(image)
}
