import { z } from 'zod'
import { TypographySchema } from './typography'

const color = z.string().regex(/^#[0-9a-f]{6}$/i)
export const ZoneAppearanceSchema = z.object({
  textColor: color.default('#18201C'),
  backgroundColor: color.default('#FFFFFA'),
  borderColor: color.default('#34423B'),
  fontSize: z.number().finite().min(10).max(72).default(20),
  fontWeight: z.number().int().min(100).max(900).default(700),
  uppercase: z.boolean().optional(),
  borderWidth: z.number().finite().min(0).max(8).default(1),
  borderRadius: z.number().finite().min(0).max(32).default(2),
  paddingX: z.number().finite().min(2).max(40).default(10),
  paddingY: z.number().finite().min(2).max(30).default(4),
  maxWidth: z.number().finite().min(80).max(500).default(300),
})
// Keep old per-label appearance readable when importing existing projects.
export const ZoneSchema = ZoneAppearanceSchema.extend({
  id: z.string().min(1),
  title: z.string().max(160),
  translations: z.record(z.string(), z.string().max(160)).default({}),
  position: z.object({ x: z.number().finite().min(0).max(1), y: z.number().finite().min(0).max(1) }),
  visible: z.boolean().default(true),
})
const uniqueIds = (entries: readonly { id: string }[]) => new Set(entries.map(entry => entry.id)).size === entries.length

/** Only the parts of the shared appearance a category or a single zone may change. */
export const ZoneAppearanceOverrideSchema = ZoneAppearanceSchema.pick({ textColor: true, backgroundColor: true, borderColor: true, fontSize: true }).partial()
export type ZoneAppearanceOverride = z.infer<typeof ZoneAppearanceOverrideSchema>
const zoomScale = z.number().finite().min(0.1).max(4)

/** A published zone: the label plus what its category decided in the admin. */
export const PublishedZoneSchema = ZoneSchema.extend({
  /** Category and zone changes of the shared appearance. */
  appearanceOverride: ZoneAppearanceOverrideSchema.optional(),
  /** Zoom (1 = whole map) up to which the zone is shown; unset = the shared threshold. */
  hideAtZoom: zoomScale.optional(),
})
/** Published zone settings (public contract): shared appearance, shared threshold and the zones. */
export const ZoneSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  threshold: zoomScale.default(1),
  typography: TypographySchema.optional(),
  appearance: ZoneAppearanceSchema.optional(),
  labels: z.array(PublishedZoneSchema).max(200).default([]).refine(uniqueIds, 'Duplicate zone IDs'),
})

/** Zone categories live in the admin; publishing resolves them into the zones. */
export const ZoneCategorySchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  visible: z.boolean().default(true),
  appearance: ZoneAppearanceOverrideSchema.optional(),
  /** Zoom (1 = whole map) up to which visitors see the zones of this category. */
  hideAtZoom: zoomScale.optional(),
})
export const EditorZoneSchema = ZoneSchema.extend({
  categoryId: z.string().min(1).optional(),
  appearanceOverride: ZoneAppearanceOverrideSchema.optional(),
})
/** Zone settings of the admin: the published shape plus categories. */
export const EditorZoneSettingsSchema = ZoneSettingsSchema.extend({
  categories: z.array(ZoneCategorySchema).max(50).optional().refine(categories => !categories || uniqueIds(categories), 'Duplicate zone category IDs'),
  labels: z.array(EditorZoneSchema).max(200).default([]).refine(uniqueIds, 'Duplicate zone IDs'),
})
export type ZoneCategory = z.infer<typeof ZoneCategorySchema>
export type Zone = z.infer<typeof EditorZoneSchema>
export type PublishedZone = z.infer<typeof PublishedZoneSchema>
export type ZoneSettings = z.infer<typeof EditorZoneSettingsSchema>
export type PublishedZoneSettings = z.infer<typeof ZoneSettingsSchema>
/** Admin or published zone settings; both resolve to the published shape. */
export type AnyZoneSettings = Omit<PublishedZoneSettings, 'labels'> & {
  categories?: ZoneCategory[]
  labels: Array<PublishedZone & { categoryId?: string }>
}
export const DEFAULT_ZONES: ZoneSettings = { enabled: true, threshold: 1, labels: [] }

export function zoneTitle(zone: Pick<Zone, 'title' | 'translations'>, locale: string, defaultLocale: string): string {
  return (locale !== defaultLocale ? zone.translations[locale]?.trim() : '') || zone.title || 'Unbenannte Zone'
}
export function zoneAppearance(settings: Pick<AnyZoneSettings, 'appearance' | 'labels'> | undefined) {
  return settings?.appearance ?? ZoneAppearanceSchema.parse(settings?.labels[0] ?? {})
}
export function zoneCategory(settings: Pick<AnyZoneSettings, 'categories'> | undefined, zone: { categoryId?: string }): ZoneCategory | undefined {
  return zone.categoryId ? settings?.categories?.find(category => category.id === zone.categoryId) : undefined
}
/** Admin view: shared appearance, then the category, then the zone's own changes. */
export function effectiveZoneAppearance(settings: ZoneSettings | undefined, zone: Zone) {
  return { ...zoneAppearance(settings), ...zoneCategory(settings, zone)?.appearance, ...zone.appearanceOverride }
}
/** Visible for visitors: the zone itself and its category are switched on. */
export function zoneShown(settings: Pick<AnyZoneSettings, 'categories'> | undefined, zone: { visible: boolean; categoryId?: string }): boolean {
  return zone.visible && zoneCategory(settings, zone)?.visible !== false
}

/**
 * The published shape: categories stay in the admin; their visibility,
 * appearance and hideAtZoom are written into each zone. Published settings
 * pass through unchanged.
 */
export function publishedZoneSettings(settings: AnyZoneSettings): PublishedZoneSettings {
  const { categories: _categories, labels, ...shared } = settings
  void _categories
  return {
    ...shared,
    labels: labels.map(({ categoryId, appearanceOverride, hideAtZoom, ...zone }) => {
      const category = zoneCategory(settings, { categoryId })
      const appearance = { ...category?.appearance, ...appearanceOverride }
      const hideAt = category?.hideAtZoom ?? hideAtZoom
      return {
        ...zone,
        visible: zoneShown(settings, { visible: zone.visible, categoryId }),
        ...(Object.keys(appearance).length ? { appearanceOverride: appearance } : {}),
        ...(hideAt !== undefined ? { hideAtZoom: hideAt } : {}),
      }
    }),
  }
}

/** Appearance of a published zone. */
export function publishedZoneAppearance(settings: Pick<PublishedZoneSettings, 'appearance' | 'labels'> | undefined, zone: PublishedZone) {
  return { ...zoneAppearance(settings), ...zone.appearanceOverride }
}
/** Zoom up to which a published zone is shown. */
export function zoneHideAt(settings: Pick<PublishedZoneSettings, 'threshold'> | undefined, zone: Pick<PublishedZone, 'hideAtZoom'>): number {
  return zone.hideAtZoom ?? settings?.threshold ?? 1
}
/** Whether visitors see this published zone at the given zoom scale (1 = whole map). */
export function zoneVisibleAt(settings: PublishedZoneSettings | undefined, zone: PublishedZone, zoomScale: number): boolean {
  return Boolean(settings?.enabled && zone.visible && zone.title.trim() && zoomScale <= zoneHideAt(settings, zone))
}
/** Whether any zone is shown at the given zoom scale. */
export function showZones(settings: AnyZoneSettings | undefined, zoomScale: number): boolean {
  if (!settings) return false
  const published = publishedZoneSettings(settings)
  return published.labels.some(zone => zoneVisibleAt(published, zone, zoomScale))
}
/**
 * Whether the points of a category are shown at the given zoom scale. With
 * showAtZoom they appear from that zoom on; without it they appear once the
 * shared zone switch has passed (the behaviour before zoom per category).
 */
export function pointsVisibleAt(settings: AnyZoneSettings | undefined, showAtZoom: number | undefined, zoomScale: number): boolean {
  if (showAtZoom !== undefined) return zoomScale >= showAtZoom
  if (!settings?.enabled || zoomScale > settings.threshold) return true
  const published = publishedZoneSettings(settings)
  return !published.labels.some(zone => zone.visible && zone.title.trim())
}
/** Screen box of a rendered zone label in pixels. */
export type ZoneLabelBox = { id: string; left: number; top: number; right: number; bottom: number }
/**
 * Labels to hide because they would cover a label shown before them: the list order is the
 * priority (earlier zones win). Labels without a size (not rendered) are neither hidden nor in the way.
 */
export function overlappingZoneLabels(boxes: readonly ZoneLabelBox[], gap = 4): Set<string> {
  const kept: ZoneLabelBox[] = []
  const hidden = new Set<string>()
  for (const box of boxes) {
    if (box.right <= box.left || box.bottom <= box.top) continue
    const covers = kept.some(other => box.left < other.right + gap && box.right + gap > other.left && box.top < other.bottom + gap && box.bottom + gap > other.top)
    if (covers) hidden.add(box.id)
    else kept.push(box)
  }
  return hidden
}

/** Zoom scales at which something switches; a map only needs to react when one is crossed. */
export function zoomBreakpoints(settings: AnyZoneSettings | undefined, showAtZooms: ReadonlyArray<number | undefined>): number[] {
  const published = settings ? publishedZoneSettings(settings) : undefined
  const values = [published?.threshold, ...(published?.labels.map(zone => zoneHideAt(published, zone)) ?? []), ...showAtZooms]
  return [...new Set(values.filter((value): value is number => value !== undefined))].sort((a, b) => a - b)
}