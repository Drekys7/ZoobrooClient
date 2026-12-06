import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PublishedZooMap } from '../public-contract/published-zoo-map'
import { ZooInfoPanel } from './ZooInfoPanel'
import { hasZooInfo, zooInfo } from './zoo-info'

afterEach(cleanup)

const profile: NonNullable<PublishedZooMap['profile']> = {
  name: 'Naturwelten Zoo',
  logo: null,
  websiteUrl: 'https://zoo.example/',
  ticketsUrl: 'https://zoo.example/tickets',
  imprintUrl: 'https://zoo.example/impressum',
  privacyUrl: 'https://zoo.example/datenschutz',
  phone: '+49 (541) 12 34-0',
  email: 'info@zoo.example',
  address: 'Zooweg 1\n12345 Tierstadt',
  openingHours: 'Täglich 9–18 Uhr',
  mainEntranceItemId: 'entrance',
  translations: { de: { name: 'Naturwelten Zoo', openingHours: 'Täglich 9–18 Uhr' }, en: { openingHours: 'Daily 9 am – 6 pm' } },
}

describe('zooInfo', () => {
  it('localizes opening hours and falls back to the default language for missing fields', () => {
    const info = zooInfo(profile, 'en', 'de')
    expect(info.name).toBe('Naturwelten Zoo')
    expect(info.openingHours).toBe('Daily 9 am – 6 pm')
    expect(zooInfo(profile, 'fr', 'de').openingHours).toBe('Täglich 9–18 Uhr')
  })

  it('turns the written phone number into a dialable link', () => {
    expect(zooInfo(profile, 'de', 'de').phoneHref).toBe('tel:+4954112340')
    expect(zooInfo({ ...profile, phone: 'auf Anfrage' }, 'de', 'de').phoneHref).toBeNull()
  })

  it('has nothing to show when the profile only names the zoo', () => {
    const bare = zooInfo({ name: 'Zoo', logo: null, mainEntranceItemId: null }, 'de', 'de')
    expect(hasZooInfo(bare, false)).toBe(false)
    expect(hasZooInfo({ ...bare, mainEntranceItemId: 'entrance' }, false)).toBe(false)
    expect(hasZooInfo({ ...bare, mainEntranceItemId: 'entrance' }, true)).toBe(true)
    expect(hasZooInfo(zooInfo(profile, 'de', 'de'), false)).toBe(true)
  })
})

describe('ZooInfoPanel', () => {
  it('shows hours, contacts and links, opening external pages in a new tab', () => {
    render(<ZooInfoPanel info={zooInfo(profile, 'de', 'de')} locale="de" onClose={() => {}} />)
    expect(screen.getByRole('dialog', { name: 'Naturwelten Zoo' })).toBeTruthy()
    expect(screen.getByText('Täglich 9–18 Uhr')).toBeTruthy()
    const tickets = screen.getByRole('link', { name: 'Tickets kaufen' })
    expect(tickets.getAttribute('href')).toBe('https://zoo.example/tickets')
    expect(tickets.getAttribute('target')).toBe('_blank')
    expect(tickets.getAttribute('rel')).toBe('noopener noreferrer')
    expect(screen.getByRole('link', { name: 'Website' }).getAttribute('href')).toBe('https://zoo.example/')
    expect(screen.getByRole('link', { name: '+49 (541) 12 34-0' }).getAttribute('href')).toBe('tel:+4954112340')
    expect(screen.getByRole('link', { name: 'info@zoo.example' }).getAttribute('href')).toBe('mailto:info@zoo.example')
    expect(screen.getByRole('link', { name: 'Impressum' }).getAttribute('href')).toBe('https://zoo.example/impressum')
    expect(screen.getByRole('link', { name: 'Datenschutz' }).getAttribute('href')).toBe('https://zoo.example/datenschutz')
    expect(screen.queryByRole('button', { name: 'Eingang auf der Karte zeigen' })).toBeNull()
  })

  it('hides missing sections and offers the entrance on the map', () => {
    const onShowEntrance = vi.fn()
    const onClose = vi.fn()
    render(<ZooInfoPanel info={zooInfo({ name: 'Zoo', logo: null, mainEntranceItemId: 'entrance', openingHours: 'Daily' }, 'en', 'en')} locale="en" onShowEntrance={onShowEntrance} onClose={onClose} />)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Entrance' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Contact' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show entrance on map' }))
    expect(onShowEntrance).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'Close zoo info' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
