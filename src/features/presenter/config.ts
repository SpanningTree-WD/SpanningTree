/**
 * Presenter settings that travel alongside a .pptx file.
 * They are stored on the PPTX attachment and passed to <SlidePresenter>.
 */

export const PPTX_MEDIA_TYPE = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'

export interface PresenterLink {
  /** text shown to viewers, e.g. "spanningtree-math.web.app/mst" */
  text: string
  /**
   * where the link really goes: a page on this site ("/mathematics/…") or an https URL.
   * Without it the link is a placeholder: it shows its text and goes nowhere.
   */
  href?: string
}

/** An object on a slide that makes the link wiggle when tapped. */
export interface NudgeTarget {
  /** slide number as shown in the deck (usually from 1; slides added in code may use 0) */
  slide: number
  /** shape id from the deck (stable while the file does not change) */
  shapeId: string
  /** shape name at the time it was picked; used when ids change after re-saving */
  name?: string
  /** action number to run when tapped (see taggedTap.ts); omitted = 0, shake the link */
  action?: number
}

export interface PresenterConfig {
  /** the link on slides that have no entry in `slideLinks` */
  link?: PresenterLink
  /**
   * per-slide starting link, keyed by slide number; `null` = no link (grayed out:
   * a dimmed circle in landscape, no link text in portrait). Tap actions can still
   * switch it on with `controls.setLink`.
   */
  slideLinks?: Record<string, PresenterLink | null>
  nudgeTargets?: NudgeTarget[]
}

/** Action numbers 0–3 are built in; custom actions defined in code start here (see docs/PRESENTER_ACTIONS.md). */
export const FIRST_CUSTOM_ACTION = 4

/** Object names that contain this tag nudge the link without any configuration. */
export const NUDGE_NAME_TAG = '#nudge'

const MAX_TARGETS = 500
/** largest action number */
export const MAX_ACTION = 9999

/** Only same-site paths and https URLs are allowed as link targets. */
export function safeHref(href: string | undefined): string | undefined {
  const value = (href ?? '').trim()
  if (!value) return undefined
  if (value.startsWith('/') && !value.startsWith('//')) return value
  if (/^https:\/\/[^\s]+$/i.test(value)) return value
  return undefined
}

/** Validates settings from storage or user input; drops anything unsafe or malformed. */
export function sanitizePresenterConfig(input: unknown): PresenterConfig {
  const out: PresenterConfig = {}
  if (!input || typeof input !== 'object') return out
  const raw = input as Record<string, unknown>
  const link = sanitizeLink(raw.link)
  if (link) out.link = link
  if (raw.slideLinks && typeof raw.slideLinks === 'object' && !Array.isArray(raw.slideLinks)) {
    const slideLinks: Record<string, PresenterLink | null> = {}
    for (const [key, value] of Object.entries(raw.slideLinks as Record<string, unknown>)) {
      const n = Number(key)
      if (!Number.isInteger(n) || n < 0 || n > 10000) continue
      if (value === null) slideLinks[String(n)] = null
      else {
        const l = sanitizeLink(value)
        if (l) slideLinks[String(n)] = l
      }
    }
    if (Object.keys(slideLinks).length) out.slideLinks = slideLinks
  }
  if (Array.isArray(raw.nudgeTargets)) {
    const seen = new Set<string>()
    out.nudgeTargets = []
    for (const t of raw.nudgeTargets.slice(0, MAX_TARGETS)) {
      if (!t || typeof t !== 'object') continue
      const { slide, shapeId, name, action } = t as Record<string, unknown>
      if (typeof slide !== 'number' || !Number.isInteger(slide) || slide < 0 || slide > 10000) continue
      if (typeof shapeId !== 'string' || !shapeId || shapeId.length > 100) continue
      const key = `${slide}:${shapeId}`
      if (seen.has(key)) continue
      seen.add(key)
      const validAction = typeof action === 'number' && Number.isInteger(action) && action > 0 && action <= MAX_ACTION
      out.nudgeTargets.push({
        slide,
        shapeId,
        ...(typeof name === 'string' && name ? { name: name.slice(0, 200) } : {}),
        ...(validAction ? { action } : {}),
      })
    }
  }
  return out
}

/**
 * A link from storage or code: a safe address, or a text-only placeholder.
 * An address that is present but unsafe (javascript:, http:, //…) drops the whole link.
 */
export function sanitizeLink(input: unknown): PresenterLink | undefined {
  if (!input || typeof input !== 'object') return undefined
  const l = input as Record<string, unknown>
  const text = typeof l.text === 'string' ? l.text.trim().slice(0, 200) : ''
  if (l.href === undefined || l.href === null || l.href === '') return text ? { text } : undefined
  const href = safeHref(typeof l.href === 'string' ? l.href : undefined)
  return href ? { text: text || href, href } : undefined
}

/** The link a slide starts with: its own entry, else the deck link, else none. */
export function linkForSlide(config: PresenterConfig | undefined, slide: number): PresenterLink | null {
  const own = config?.slideLinks?.[String(slide)]
  if (own !== undefined) return own
  return config?.link ?? null
}

/** Action number from an object name: "#nudge" → 0, "#nudge12" → 12, no tag → undefined. */
export function nameTagAction(name: string): number | undefined {
  const m = /#nudge(\d*)/i.exec(name)
  if (!m) return undefined
  const n = m[1] ? Number(m[1]) : 0
  return n <= MAX_ACTION ? n : 0
}

/**
 * The action number of a tapped shape, or undefined when it is not tagged.
 * A tag picked in the admin settings wins over a "#nudge" name tag.
 */
export function taggedAction(config: PresenterConfig | undefined, slide: number, shapeId: string, name: string): number | undefined {
  const picked =
    config?.nudgeTargets?.find((t) => t.slide === slide && t.shapeId === shapeId) ??
    config?.nudgeTargets?.find((t) => t.slide === slide && !!t.name && t.name === name)
  if (picked) return picked.action ?? 0
  return nameTagAction(name)
}

/** Whether tapping a shape runs a tagged-object action. */
export function isNudgeTarget(config: PresenterConfig | undefined, slide: number, shapeId: string, name: string): boolean {
  return taggedAction(config, slide, shapeId, name) !== undefined
}
