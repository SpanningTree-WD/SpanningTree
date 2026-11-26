import { liveActions } from './livePresentation'
import type { TapActions } from './taggedTap'

/**
 * Custom actions for tagged slide objects, written in code, per page.
 * How to add one: docs/PRESENTER_ACTIONS.md
 *
 * Key:   "<collection>/<slug>"            every deck on that article page
 *        "<collection>/<slug>/<assetId>"  one deck only (wins over the page key)
 * Value: functions by action number, 4 and up (0–3 are built in).
 */
export const pageActions: Record<string, TapActions> = {
  // the public page /live-presentation (links per slide: livePresentation.ts)
  'live-presentation': liveActions,
}

/** Custom actions for a deck: the page's functions, overridden by the deck's own. */
export function actionsFor(collection: string, slug: string, assetId: string): TapActions {
  return { ...pageActions[`${collection}/${slug}`], ...pageActions[`${collection}/${slug}/${assetId}`] }
}
