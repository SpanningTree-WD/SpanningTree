import { FIRST_CUSTOM_ACTION, type PresenterLink } from './config'
import type { TaggedHit } from './runtime/player'

export type { TaggedHit }

/**
 * Tagged objects and action numbers
 *
 * Every tagged object carries an action number (0 when none is given). The
 * number picks what happens when the object is tapped:
 *   0–3   built-in actions below, the same everywhere
 *   4+    functions written in code for a page, in `pageActions.ts`
 *         (how-to: docs/PRESENTER_ACTIONS.md)
 * Unknown numbers fall back to action 0, so a typo never leaves a dead object.
 */

/** What a tap action can do with the presenter. */
export interface PresenterControls {
  /** the playful shake of the link (the default reaction) */
  shakeLink: () => void
  /** follow the link, as if it was tapped */
  openLink: () => void
  /** open another address (a page on this site or an https URL) */
  openUrl: (href: string) => void
  next: () => void
  prev: () => void
  /** jump to a slide by its number */
  goToSlide: (n: number) => void
  /** leave the presenter, as the back arrow does */
  back: () => void
  /**
   * switch the link to this one; it appears instantly and starts its shake.
   * Without `href` it is a placeholder that shows its text and goes nowhere.
   */
  setLink: (link: PresenterLink) => void
  /** gray the link out (hidden in portrait) until the slide changes or setLink runs */
  clearLink: () => void
}

export type TaggedTapHandler = (tap: TaggedHit, controls: PresenterControls) => void

/** Custom functions for one page or deck, keyed by action number (4 and up). */
export type TapActions = Record<number, TaggedTapHandler>

export const DEFAULT_TAP_ACTION = 0

export const builtInTapActions: Record<number, { label: string; run: TaggedTapHandler }> = {
  0: { label: '링크 흔들기', run: (_tap, c) => c.shakeLink() },
  1: { label: '링크 열기', run: (_tap, c) => c.openLink() },
  2: { label: '다음 슬라이드', run: (_tap, c) => c.next() },
  3: { label: '이전 슬라이드', run: (_tap, c) => c.prev() },
}

/** The function for a number: a custom one (4+), a built-in (0–3), or the default shake. */
export function resolveTapAction(id: number | undefined, custom?: TapActions): TaggedTapHandler {
  const n = id ?? DEFAULT_TAP_ACTION
  if (n >= FIRST_CUSTOM_ACTION && custom?.[n]) return custom[n]
  return (builtInTapActions[n] ?? builtInTapActions[DEFAULT_TAP_ACTION]).run
}
