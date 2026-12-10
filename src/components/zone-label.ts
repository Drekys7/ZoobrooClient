import { DEFAULT_ZONE_IMAGE_HEIGHT } from '../domain/zones'

/**
 * Shows a zone label as the zoo's own lettering: the picture at a fixed screen height instead of
 * the text sign. The zone name stays the picture's alternative text. `onLoad` runs once the
 * picture has its size (labels are measured to keep them from covering each other).
 * Kept identical in ZooBrooAdmin and ZoobrooClient.
 */
export function showZoneImage(label: HTMLElement, url: string, height: number | undefined, onLoad: () => void) {
  label.classList.add('map-zone-label--image')
  Object.assign(label.style, { backgroundColor: 'transparent', border: 'none', borderRadius: '0', padding: '0', maxWidth: 'none' })
  const image = document.createElement('img')
  image.alt = label.textContent ?? ''
  image.draggable = false
  image.decoding = 'async'
  image.style.height = `${height ?? DEFAULT_ZONE_IMAGE_HEIGHT}px`
  image.addEventListener('load', onLoad, { once: true })
  image.src = url
  label.replaceChildren(image)
}
