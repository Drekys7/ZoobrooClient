/**
 * Where the visitor map gets its data from.
 *
 * - `VITE_MAP_MANIFEST_URL` set: exactly that manifest (development and special deployments).
 * - `VITE_STORAGE_BUCKET` set (production with Firebase): the zoo comes from the address
 *   https://<host>/<slug>; its live manifest is `maps/<slug>/manifest.json` in Firebase Storage,
 *   written by the admin's publish function. Without a slug the visitor's last zoo opens (an
 *   installed app starts at "/"), otherwise a hint to scan the QR code.
 * - Neither: the map bundled in `public/data` (local development, `npm run sync:admin`).
 */
export type MapSource =
  | { kind: 'manifest'; manifestUrl: string; slug: string | null; replacePath?: string }
  | { kind: 'no-zoo' }
  | { kind: 'not-found' }

export type MapSourceEnv = {
  BASE_URL: string
  VITE_MAP_MANIFEST_URL?: string
  VITE_STORAGE_BUCKET?: string
  /** Firebase Storage API; the emulator in development (http://127.0.0.1:9199). */
  VITE_STORAGE_API?: string
}

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
/** Same list as RESERVED_SLUGS in ZooBrooAdmin/src/application/zoo-admin.ts. */
const RESERVED_SLUGS = new Set(['admin', 'api', 'app', 'assets', 'data', 'index', 'manifest', 'pwa', 'static', 'sw', 'workbox'])
export const LAST_SLUG_KEY = 'zoobroo:last-zoo'
const DEFAULT_STORAGE_API = 'https://firebasestorage.googleapis.com'

/** Public download URL of a Storage object through the Firebase Storage API (same as the admin). */
export function storageObjectUrl(api: string, bucket: string, path: string): string {
  return `${api.replace(/\/$/, '')}/v0/b/${encodeURIComponent(bucket)}/o/${encodeURIComponent(path)}?alt=media`
}

/** The zoo address of a path: its first segment, if it is a valid, unreserved slug. */
export function slugFromPath(pathname: string): string | null {
  const first = pathname.split('/').find(Boolean)
  if (!first) return null
  let slug: string
  try { slug = decodeURIComponent(first).toLowerCase() } catch { return null }
  return SLUG.test(slug) && !RESERVED_SLUGS.has(slug) ? slug : null
}

export function resolveMapSource(location: Pick<Location, 'href' | 'pathname'>, env: MapSourceEnv, lastSlug: string | null = null): MapSource {
  if (env.VITE_MAP_MANIFEST_URL) return { kind: 'manifest', manifestUrl: new URL(env.VITE_MAP_MANIFEST_URL, location.href).href, slug: null }
  const bucket = env.VITE_STORAGE_BUCKET
  if (!bucket) return { kind: 'manifest', manifestUrl: new URL(`${env.BASE_URL}data/manifest.json`, location.href).href, slug: null }
  const manifest = (slug: string) => storageObjectUrl(env.VITE_STORAGE_API || DEFAULT_STORAGE_API, bucket, `maps/${slug}/manifest.json`)
  const slug = slugFromPath(location.pathname)
  if (slug) return { kind: 'manifest', manifestUrl: manifest(slug), slug }
  // Only the site root opens the last zoo; a path that cannot be a zoo address is "not found".
  const root = !location.pathname.split('/').some(Boolean)
  const remembered = lastSlug && slugFromPath(lastSlug)
  if (root && remembered) return { kind: 'manifest', manifestUrl: manifest(remembered), slug: remembered, replacePath: `/${remembered}` }
  return root ? { kind: 'no-zoo' } : { kind: 'not-found' }
}

function readLastSlug(): string | null {
  try { return localStorage.getItem(LAST_SLUG_KEY) } catch { return null }
}

export function rememberSlug(slug: string) {
  try { localStorage.setItem(LAST_SLUG_KEY, slug) } catch { /* Optional convenience. */ }
}

/** Source of the current page. */
export function currentMapSource(): MapSource {
  return resolveMapSource(location, import.meta.env, readLastSlug())
}
