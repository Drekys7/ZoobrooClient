import type { PublishedZooMap } from '../public-contract/published-zoo-map'

type PublishedProfile = NonNullable<PublishedZooMap['profile']>

export interface ZooInfo {
  name: string
  logoUrl: string | null
  openingHours: string
  ticketsUrl?: string
  websiteUrl?: string
  imprintUrl?: string
  privacyUrl?: string
  address: string
  phone: string
  phoneHref: string | null
  email: string
  mainEntranceItemId: string | null
}

const text = (value: string | undefined) => value?.trim() ?? ''

/** Visitor-facing profile data in the chosen language; translated fields fall back to the default language. */
export function zooInfo(profile: PublishedProfile, locale: string, defaultLocale: string): ZooInfo {
  const translation = profile.translations?.[locale]
  const fallback = profile.translations?.[defaultLocale]
  const phone = text(profile.phone)
  const dialable = phone.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '')
  return {
    name: text(translation?.name) || text(fallback?.name) || profile.name.trim(),
    logoUrl: profile.logo?.url ?? null,
    openingHours: text(translation?.openingHours) || text(fallback?.openingHours) || text(profile.openingHours),
    ticketsUrl: profile.ticketsUrl, websiteUrl: profile.websiteUrl,
    imprintUrl: profile.imprintUrl, privacyUrl: profile.privacyUrl,
    address: text(profile.address), phone, phoneHref: dialable.replace('+', '').length >= 3 ? `tel:${dialable}` : null,
    email: text(profile.email), mainEntranceItemId: profile.mainEntranceItemId,
  }
}

/** True when the panel has more to show than the zoo's name. */
export function hasZooInfo(info: ZooInfo, entranceVisible: boolean): boolean {
  return Boolean(info.openingHours || info.ticketsUrl || info.websiteUrl || info.imprintUrl || info.privacyUrl
    || info.address || info.phone || info.email || (info.mainEntranceItemId && entranceVisible))
}
