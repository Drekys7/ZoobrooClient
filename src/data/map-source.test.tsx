import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { HttpMapRepository, MapNotFoundError } from './map-repository'
import { resolveMapSource, slugFromPath, storageObjectUrl } from './map-source'

afterEach(cleanup)

/** App guards the page zoom on #root, like in index.html. */
const intoRoot = () => ({ container: document.body.appendChild(Object.assign(document.createElement('div'), { id: 'root' })) })

const at = (path: string) => ({ href: `https://karte.zoobroo.example${path}`, pathname: path.split('?')[0] })
const firebase = { BASE_URL: '/', VITE_STORAGE_BUCKET: 'zoobros-dev.firebasestorage.app' }
const manifestOf = (slug: string) => `https://firebasestorage.googleapis.com/v0/b/zoobros-dev.firebasestorage.app/o/maps%2F${slug}%2Fmanifest.json?alt=media`

describe('slugFromPath', () => {
  it('takes the first path segment if it can be a zoo address', () => {
    expect(slugFromPath('/zoo-osnabrueck')).toBe('zoo-osnabrueck')
    expect(slugFromPath('/zoo-osnabrueck/')).toBe('zoo-osnabrueck')
    expect(slugFromPath('/Zoo-Osnabrueck/tiere/loewe')).toBe('zoo-osnabrueck')
    expect(slugFromPath('/')).toBeNull()
    expect(slugFromPath('/zoo_osnabrueck')).toBeNull()
    expect(slugFromPath('/-zoo')).toBeNull()
    expect(slugFromPath('/data')).toBeNull()
    expect(slugFromPath('/%E0%A4%A')).toBeNull()
  })
})

describe('resolveMapSource', () => {
  it('loads the live manifest of the zoo in the address from Firebase Storage', () => {
    expect(resolveMapSource(at('/zoo-osnabrueck'), firebase)).toEqual({ kind: 'manifest', manifestUrl: manifestOf('zoo-osnabrueck'), slug: 'zoo-osnabrueck' })
    expect(resolveMapSource(at('/zoo-osnabrueck'), firebase, 'testzoo')).toMatchObject({ slug: 'zoo-osnabrueck' })
  })

  it('opens the last zoo at the site root and otherwise asks for the QR code', () => {
    expect(resolveMapSource(at('/'), firebase, 'testzoo-nord')).toEqual({ kind: 'manifest', manifestUrl: manifestOf('testzoo-nord'), slug: 'testzoo-nord', replacePath: '/testzoo-nord' })
    expect(resolveMapSource(at('/'), firebase)).toEqual({ kind: 'no-zoo' })
    expect(resolveMapSource(at('/'), firebase, '../evil')).toEqual({ kind: 'no-zoo' })
  })

  it('reports addresses that can never be a zoo as not found', () => {
    expect(resolveMapSource(at('/data'), firebase, 'testzoo-nord')).toEqual({ kind: 'not-found' })
    expect(resolveMapSource(at('/kein zoo'), firebase)).toEqual({ kind: 'not-found' })
  })

  it('uses the emulator, a fixed manifest or the bundled map when configured so', () => {
    expect(resolveMapSource(at('/testzoo-nord'), { ...firebase, VITE_STORAGE_BUCKET: 'demo-zoobros.appspot.com', VITE_STORAGE_API: 'http://127.0.0.1:9199' }))
      .toMatchObject({ manifestUrl: 'http://127.0.0.1:9199/v0/b/demo-zoobros.appspot.com/o/maps%2Ftestzoo-nord%2Fmanifest.json?alt=media' })
    expect(resolveMapSource(at('/egal'), { ...firebase, VITE_MAP_MANIFEST_URL: 'https://cdn.example/manifest.json' })).toEqual({ kind: 'manifest', manifestUrl: 'https://cdn.example/manifest.json', slug: null })
    expect(resolveMapSource(at('/'), { BASE_URL: './' })).toEqual({ kind: 'manifest', manifestUrl: 'https://karte.zoobroo.example/data/manifest.json', slug: null })
  })

  it('builds Storage URLs exactly like the publish function of the admin', () => {
    expect(storageObjectUrl('http://127.0.0.1:9199/', 'demo-zoobros.appspot.com', 'zoos/zoo-nord/published/manifest.json'))
      .toBe('http://127.0.0.1:9199/v0/b/demo-zoobros.appspot.com/o/zoos%2Fzoo-nord%2Fpublished%2Fmanifest.json?alt=media')
  })
})

describe('unknown zoo', () => {
  it('turns a missing manifest into MapNotFoundError', async () => {
    const repository = new HttpMapRepository('https://storage.example/maps%2Fnope%2Fmanifest.json', async () => new Response('{}', { status: 404 }))
    await expect(repository.getManifest(new AbortController().signal)).rejects.toBeInstanceOf(MapNotFoundError)
    const broken = new HttpMapRepository('https://storage.example/m.json', async () => new Response('', { status: 500 }))
    await expect(broken.getManifest(new AbortController().signal)).rejects.not.toBeInstanceOf(MapNotFoundError)
  })

  it('shows "not found" instead of a network error', async () => {
    const repository = { cacheKey: `test-${Math.random()}`, getManifest: async () => { throw new MapNotFoundError('x') }, getSnapshot: async () => { throw new Error('unused') } }
    render(<App source={{ kind: 'manifest', manifestUrl: 'x', slug: 'nope' }} repository={repository} />, intoRoot())
    expect(await screen.findByRole('heading', { name: 'Karte nicht gefunden' })).toBeTruthy()
    expect(screen.queryByText(/Internetverbindung/)).toBeNull()
  })

  it('asks for the QR code when no zoo is known', () => {
    render(<App source={{ kind: 'no-zoo' }} />, intoRoot())
    expect(screen.getByText(/Scanne den QR-Code/)).toBeTruthy()
  })
})
