import { Clock3, ExternalLink, Globe, Info, LocateFixed, Mail, MapPin, Phone, Ticket, X } from 'lucide-react'
import { visitorCopy } from './visitor-i18n'
import type { ZooInfo } from './zoo-info'

interface ZooInfoPanelProps {
  info: ZooInfo
  locale: string
  /** Omitted when the main entrance is not on the visitor map. */
  onShowEntrance?: () => void
  onClose: () => void
}

const external = { target: '_blank', rel: 'noopener noreferrer' } as const

/** Opening hours, contacts and links of the zoo; reuses the events sheet layout. */
export function ZooInfoPanel({ info, locale, onShowEntrance, onClose }: ZooInfoPanelProps) {
  const copy = visitorCopy(locale)
  const hasContact = Boolean(info.address || info.phone || info.email)
  return (
    <div className="map-client-events__overlay" onClick={onClose}>
      <section className="map-client-events__sheet zoo-info" role="dialog" aria-modal="true" aria-labelledby="zoo-info-title" onClick={(event) => event.stopPropagation()}>
        <header className="map-client-events__header">
          {info.logoUrl
            ? <img className="zoo-info__logo" src={info.logoUrl} alt="" />
            : <span className="map-client-events__header-icon" aria-hidden="true"><Info size={19} strokeWidth={1.9} /></span>}
          <div>
            <span>{copy.zooInfo}</span>
            <h2 id="zoo-info-title">{info.name}</h2>
          </div>
          <button type="button" aria-label={copy.closeZooInfo} onClick={onClose}><X size={15} strokeWidth={2} /></button>
        </header>

        <div className="map-client-events__scroll">
          <div className="zoo-info__content">
            {info.openingHours ? (
              <section className="zoo-info__card" aria-labelledby="zoo-info-hours">
                <h3 id="zoo-info-hours"><Clock3 size={14} aria-hidden="true" />{copy.openingHours}</h3>
                <p className="zoo-info__hours">{info.openingHours}</p>
              </section>
            ) : null}

            {info.ticketsUrl || info.websiteUrl ? (
              <div className="zoo-info__actions">
                {info.ticketsUrl ? <a className="zoo-info__action is-primary" href={info.ticketsUrl} {...external}><Ticket size={16} aria-hidden="true" />{copy.tickets}</a> : null}
                {info.websiteUrl ? <a className="zoo-info__action" href={info.websiteUrl} {...external}><Globe size={16} aria-hidden="true" />{copy.website}</a> : null}
              </div>
            ) : null}

            {hasContact || onShowEntrance ? (
              <section className="zoo-info__card" aria-labelledby="zoo-info-contact">
                <h3 id="zoo-info-contact"><MapPin size={14} aria-hidden="true" />{hasContact ? copy.contact : copy.entrance}</h3>
                {info.address ? <p className="zoo-info__address">{info.address}</p> : null}
                {info.phone ? (
                  info.phoneHref
                    ? <a className="zoo-info__line" href={info.phoneHref}><Phone size={14} aria-hidden="true" />{info.phone}</a>
                    : <p className="zoo-info__line"><Phone size={14} aria-hidden="true" />{info.phone}</p>
                ) : null}
                {info.email ? <a className="zoo-info__line" href={`mailto:${info.email}`}><Mail size={14} aria-hidden="true" />{info.email}</a> : null}
                {onShowEntrance ? (
                  <button type="button" className="map-client-events__locate" onClick={onShowEntrance}>
                    <LocateFixed size={14} strokeWidth={1.9} />{copy.showEntrance}
                  </button>
                ) : null}
              </section>
            ) : null}

            {info.imprintUrl || info.privacyUrl ? (
              <nav className="zoo-info__legal" aria-label={`${copy.imprint} · ${copy.privacy}`}>
                {info.imprintUrl ? <a href={info.imprintUrl} {...external}>{copy.imprint}<ExternalLink size={11} aria-hidden="true" /></a> : null}
                {info.privacyUrl ? <a href={info.privacyUrl} {...external}>{copy.privacy}<ExternalLink size={11} aria-hidden="true" /></a> : null}
              </nav>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  )
}
