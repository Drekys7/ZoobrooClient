import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { PhoneClientPreview } from './PhoneClientPreview'
import { PublishedMapItemSchema } from '../public-contract/published-zoo-map'
import type { MapItem } from '../domain/models'

afterEach(cleanup)

it('shows the part of the cover photo chosen in the admin in the small card', () => {
  const now = '2026-12-15T10:00:00.000Z'
  const item = { id: 'vikunja', categoryId: 'tiere', type: 'animal', title: 'Vikunja', subtitle: '', description: '', position: { x: 0.5, y: 0.5 }, facts: [], visible: true, coverFocusX: -1, createdAt: now, updatedAt: now } as MapItem
  const { container, rerender } = render(<PhoneClientPreview item={item} category={undefined} imageUrl="/vikunja.jpg" iconUrl="/icon.svg" expanded={false} onExpand={() => {}} onClose={() => {}} />)
  expect(container.querySelector<HTMLImageElement>('.map-client-preview__image')?.style.objectPosition).toBe('0% 35%')
  rerender(<PhoneClientPreview item={{ ...item, coverFocusX: undefined }} category={undefined} imageUrl="/vikunja.jpg" iconUrl="/icon.svg" expanded={false} onExpand={() => {}} onClose={() => {}} />)
  expect(container.querySelector<HTMLImageElement>('.map-client-preview__image')?.style.objectPosition).toBe('50% 35%')
  // The published point carries the value (optional, so older snapshots stay valid).
  const published = { id: 'vikunja', categoryId: 'tiere', type: 'animal', title: 'Vikunja', subtitle: '', description: '', icon: null, image: null, position: { x: 0.5, y: 0.5 }, facts: [], visible: true, createdAt: now, updatedAt: now }
  expect(PublishedMapItemSchema.safeParse(published).success).toBe(true)
  expect(PublishedMapItemSchema.safeParse({ ...published, coverFocusX: -0.4 }).success).toBe(true)
  expect(PublishedMapItemSchema.safeParse({ ...published, coverFocusX: 2 }).success).toBe(false)
})
