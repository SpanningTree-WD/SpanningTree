import { testLinks } from './slideshowTest'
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
  // the hidden test page /slideshow-test (objects and numbers: slideshowTest.ts)
  'slideshow-test': {
    4: (_tap, c) => c.setLink(testLinks.basicLecture),
    5: (_tap, c) => c.setLink(testLinks.lteAnnForum),
    6: (_tap, c) => c.setLink(testLinks.ksaTheoremForum),
    7: (_tap, c) => c.setLink(testLinks.quantasForum),
    8: (_tap, c) => c.setLink(testLinks.abelRuffini),
    9: (_tap, c) => c.setLink(testLinks.home),
    10: (_tap, c) => c.setLink(testLinks.alumniLecture),
    11: (_tap, c) => c.setLink(testLinks.example), // slide 0 how-to example
  },

  // 'mathematics/sylows-theorems': {
  //   4: (tap, controls) => {
  //     controls.goToSlide(5)
  //     controls.shakeLink()
  //   },
  // },
}

/** Custom actions for a deck: the page's functions, overridden by the deck's own. */
export function actionsFor(collection: string, slug: string, assetId: string): TapActions {
  return { ...pageActions[`${collection}/${slug}`], ...pageActions[`${collection}/${slug}/${assetId}`] }
}
