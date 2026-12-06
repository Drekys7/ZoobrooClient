import { useEffect, useMemo, useState } from 'react'
import { PawPrint, QrCode, RotateCcw, SearchX } from 'lucide-react'
import { MapCanvas } from './components/MapCanvas'
import { HttpMapRepository, MapNotFoundError, type MapRepository } from './data/map-repository'
import { MapLoader } from './data/map-loader'
import { currentMapSource, rememberSlug, type MapSource } from './data/map-source'
import { toVisitorMap } from './data/visitor-map'
import type { PreparedMap } from './data/map-repository'
import { preventPageZoom } from './components/page-zoom'

type Failure = 'offline' | 'not-found'

export default function App({ source: sourceProp, repository: repositoryProp }: { source?: MapSource; repository?: MapRepository }) {
  useEffect(() => preventPageZoom(document.getElementById('root')!), [])
  const source = useMemo(() => sourceProp ?? currentMapSource(), [sourceProp])
  const repository = useMemo<MapRepository | null>(() => repositoryProp ?? (source.kind === 'manifest' ? new HttpMapRepository(source.manifestUrl) : null), [repositoryProp, source])
  const slug = source.kind === 'manifest' ? source.slug : null
  const [snapshot, setSnapshot] = useState<PreparedMap | null>(null)
  const [failed, setFailed] = useState<Failure | null>(source.kind === 'not-found' ? 'not-found' : null)
  const [retry, setRetry] = useState(0)
  const data = useMemo(() => snapshot ? toVisitorMap(snapshot) : null, [snapshot])
  const zooName = data?.profile?.name
  useEffect(() => { if (zooName) document.title = `${zooName} · Karte` }, [zooName])
  // The installed app starts at "/" and opens the last zoo; show its own address.
  useEffect(() => {
    if (source.kind === 'manifest' && source.replacePath) history.replaceState(history.state, '', `${source.replacePath}${location.search}${location.hash}`)
  }, [source])
  useEffect(() => { if (snapshot && slug) rememberSlug(slug) }, [snapshot, slug])
  useEffect(() => {
    if (!repository) return
    let storage: Storage | undefined
    try { storage = localStorage } catch { /* Works with storage disabled. */ }
    const loader = new MapLoader(repository, undefined, storage)
    let disposed = false, busy = false
    let controller: AbortController | undefined
    const refresh = async () => {
      if (busy || disposed || document.visibilityState === 'hidden') return
      busy = true
      controller = new AbortController()
      const timeout = setTimeout(() => controller?.abort(), 20_000)
      try {
        const next = await loader.refresh(controller.signal)
        if (!disposed) { setSnapshot(next); setFailed(null) }
      } catch (error) {
        if (import.meta.env.DEV && !disposed) console.warn('Map load failed', error)
        // Keep the current screen untouched when a background update fails.
        clearTimeout(timeout)
        const fallbackController = new AbortController()
        controller = fallbackController
        const fallbackTimeout = setTimeout(() => fallbackController.abort(), 10_000)
        const cached = disposed ? null : await loader.fallback(fallbackController.signal)
        clearTimeout(fallbackTimeout)
        if (!disposed) { if (cached) setSnapshot(cached); else setFailed(error instanceof MapNotFoundError ? 'not-found' : 'offline') }
      } finally { clearTimeout(timeout); busy = false }
    }
    void refresh()
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    const timer = setInterval(() => { void refresh() }, 300_000)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    const unsubscribe = repository.subscribe?.(() => { void refresh() })
    return () => { disposed = true; controller?.abort(); clearInterval(timer); unsubscribe?.(); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', onVisible) }
  }, [repository, retry])
  if (data) return <main className="app-map"><MapCanvas key={`${data.snapshot.projectId}:${data.backgroundWidth}:${data.backgroundHeight}`} data={data} /></main>
  if (source.kind === 'no-zoo') return <main className="loading-screen">
    <div className="loading-mark"><QrCode size={32} strokeWidth={1.5}/></div>
    <h1>ZooBroo</h1>
    <p>Scanne den QR-Code im Zoo,<br/>um die Karte zu öffnen.</p>
  </main>
  if (failed === 'not-found') return <main className="loading-screen">
    <div className="loading-mark"><SearchX size={32} strokeWidth={1.5}/></div>
    <h1>Karte nicht gefunden</h1>
    <p>Unter dieser Adresse gibt es keine Zoo-Karte.<br/>Bitte prüfe den Link oder scanne den QR-Code erneut.</p>
  </main>
  return <main className="loading-screen" aria-live="polite">
    <div className="loading-mark"><PawPrint size={32} strokeWidth={1.5}/></div>
    <h1>ZooBroo</h1>
    {failed ? <><p>Die Karte konnte nicht geladen werden.<br/>Bitte prüfe deine Internetverbindung.</p><button onClick={() => { setFailed(null); setRetry(value => value + 1) }}><RotateCcw size={16}/>Erneut versuchen</button></> : <><p>Dein Zoo. Deine Entdeckungsreise.</p><span className="loading-progress" role="status" aria-label="Karte wird geladen"/></>}
  </main>
}
