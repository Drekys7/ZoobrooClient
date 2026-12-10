import { currentMapSource } from './data/map-source'

/** Production only: keep Vite development and plain HTTP LAN previews untouched. */
export function registerPwa() {
  if (!import.meta.env.PROD || !window.isSecureContext || !('serviceWorker' in navigator)) return
  const base = new URL(import.meta.env.BASE_URL, location.href)
  // The first visit can load the map before the worker claims the page.
  // Re-request the manifest under its control so the next offline launch works.
  const warmManifest = () => {
    const source = currentMapSource()
    if (!navigator.serviceWorker.controller || source.kind !== 'manifest') return
    void fetch(source.manifestUrl, { cache: 'no-cache' }).catch(() => {})
  }
  navigator.serviceWorker.addEventListener('controllerchange', warmManifest)
  void navigator.serviceWorker.register(new URL('sw.js', base), { scope: base.pathname, updateViaCache: 'none' })
    .then(registration => {
      warmManifest()
      keepAppUpToDate(registration, navigator.serviceWorker, document, () => location.reload())
      let lastChecked = Date.now()
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || Date.now() - lastChecked < 3600_000) return
        lastChecked = Date.now()
        void registration.update().catch(() => {})
      })
    })
    .catch(error => console.warn('ZooBroo offline support unavailable', error))
}

type Registration = Pick<ServiceWorkerRegistration, 'waiting' | 'installing' | 'addEventListener'>
type Container = Pick<ServiceWorkerContainer, 'controller' | 'addEventListener'>
type Page = Pick<Document, 'visibilityState' | 'addEventListener'>

/**
 * A new app version (after a deploy) is installed in the background but waits, so the map never
 * reloads under the visitor's fingers. Without this it waited until every window was closed, which
 * an installed app or an open tab may never do. It now takes over at a safe moment: right at the
 * start (a version installed during the last visit, the map is still loading) or while the page is
 * hidden (the visitor switched away), then the page reloads once into the new version.
 */
export function keepAppUpToDate(registration: Registration, container: Container, page: Page, reload: () => void) {
  let switching = false
  const activate = () => {
    const waiting = registration.waiting
    // No controller = first install: nothing old to replace.
    if (!waiting || !container.controller || switching) return
    switching = true
    waiting.postMessage({ type: 'SKIP_WAITING' })
  }
  container.addEventListener('controllerchange', () => { if (switching) reload() })
  activate()
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed' && page.visibilityState === 'hidden') activate()
    })
  })
  page.addEventListener('visibilitychange', () => { if (page.visibilityState === 'hidden') activate() })
}
