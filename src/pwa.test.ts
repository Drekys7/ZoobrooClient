import { describe, expect, it, vi } from 'vitest'
import { keepAppUpToDate } from './pwa'

function setup({ waiting = false, controller = true, hidden = false } = {}) {
  const page = Object.assign(new EventTarget(), { visibilityState: hidden ? 'hidden' : 'visible' }) as EventTarget & { visibilityState: DocumentVisibilityState }
  const container = Object.assign(new EventTarget(), { controller: controller ? {} : null })
  const worker = (state: string) => Object.assign(new EventTarget(), { state, postMessage: vi.fn() })
  const registration = Object.assign(new EventTarget(), { waiting: waiting ? worker('installed') : null, installing: null as ReturnType<typeof worker> | null })
  const reload = vi.fn()
  keepAppUpToDate(registration as never, container as never, page as never, reload)
  return { page, container, registration, worker, reload }
}

describe('app updates after a deploy', () => {
  it('switches to a version that waits from the last visit right at the start, then reloads once', () => {
    const { registration, container, reload } = setup({ waiting: true })
    expect(registration.waiting!.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    container.dispatchEvent(new Event('controllerchange'))
    expect(reload).toHaveBeenCalledOnce()
  })

  it('waits while the map is in use and switches once the visitor leaves the page', () => {
    const { registration, container, page, worker, reload } = setup()
    const next = worker('installing')
    registration.installing = next
    registration.dispatchEvent(new Event('updatefound'))
    next.state = 'installed'
    registration.waiting = next
    next.dispatchEvent(new Event('statechange'))
    expect(next.postMessage).not.toHaveBeenCalled()
    page.visibilityState = 'hidden'
    page.dispatchEvent(new Event('visibilitychange'))
    expect(next.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    container.dispatchEvent(new Event('controllerchange'))
    expect(reload).toHaveBeenCalledOnce()
  })

  it('does not reload on the very first install', () => {
    const { container, reload } = setup({ waiting: true, controller: false })
    container.dispatchEvent(new Event('controllerchange'))
    expect(reload).not.toHaveBeenCalled()
  })
})
