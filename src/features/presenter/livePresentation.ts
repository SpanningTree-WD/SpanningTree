import type { NudgeTarget, PresenterConfig, PresenterLink } from './config'
import type { TapActions } from './taggedTap'

/**
 * The public page /live-presentation: the 2026 창의적 체험활동 종합보고회 deck.
 *
 * Objects are tagged two ways, and both end up here:
 *   - in the deck: a shape name containing "#nudge4", "#nudge5", … (PowerPoint's Selection Pane)
 *   - below, in `nudgeTargets`: objects (mostly pictures) tagged by shape id
 * The number says which link the object switches on; what each number means on
 * each slide is the `slideActions` table. To pick shape ids, run `npm run dev`
 * and open http://localhost:5173/live-presentation?pick (local only).
 * Guide: docs/PRESENTER_ACTIONS.md
 */

const SITE = 'https://spanningtree-math.web.app'

// ---------- the links ----------

const HOME: PresenterLink = { text: 'spanningtree-math.web.app', href: `${SITE}/` }
const ACTIVITIES: PresenterLink = { text: 'spanningtree-math.web.app/activities', href: `${SITE}/activities` }
const MINI_LECTURE_DAY: PresenterLink = { text: 'Mini Lecture Day', href: `${SITE}/activities/activities-22257934-e41c-4c71-acac-f1988635f843` }
const LTE_ANN_FORUM: PresenterLink = { text: 'Spanning Tree X LTE-ANN 인공지능 포럼', href: `${SITE}/activities/activities-28e12c6f-4c45-4463-af3b-8a8b6f1ba66b` }
const ALUMNI_LECTURE: PresenterLink = { text: '선배 초청 강연', href: `${SITE}/activities/activities-14ec4720-92c2-48eb-9c33-c7043ae2220d` }

/** A link with no page behind it (only the slide 0 example): it shows the note and goes nowhere. */
const note = (text: string): PresenterLink => ({ text })

// ---------- what each number does, per slide ----------

/** Number 4 is the home page on every slide. */
const EVERY_SLIDE: Record<number, PresenterLink> = { 4: HOME }

/** Numbers 5 and up differ per slide (slide number → action number → link). */
const slideActions: Record<number, Record<number, PresenterLink>> = {
  // slide 0 is the how-to slide built in code (introSlide.ts): its example title and picture light up an example link
  0: { 5: note('예시 링크') },
  2: { 5: ACTIVITIES, 7: MINI_LECTURE_DAY },
  3: { 6: LTE_ANN_FORUM },
  4: { 6: ALUMNI_LECTURE, 7: HOME },
  // slides 6 and 7 start on Mini Lecture Day; tapping their title or pictures brings it back and shakes it
  6: { 5: MINI_LECTURE_DAY },
  7: { 5: MINI_LECTURE_DAY },
}

/**
 * Whether a tag does anything on its slide: 0 shakes the link, 4 is the home page
 * everywhere, and the rest need an entry in `slideActions`. Objects the deck tags with
 * a number that has no entry here (pages that do not exist yet) are left inert, so
 * tapping them behaves like tapping the slide.
 */
export const isTagActive = (slide: number, action: number): boolean =>
  action === 0 || EVERY_SLIDE[action] !== undefined || slideActions[slide]?.[action] !== undefined

/**
 * Functions for action numbers 4–8 (see taggedTap.ts). Tags whose number has no
 * entry on their slide are inert (see `isTagActive`), so the tap just moves on.
 */
export const liveActions: TapActions = Object.fromEntries(
  [4, 5, 6, 7, 8].map((n) => [
    n,
    (tap, controls) => {
      const link = slideActions[tap.slide]?.[n] ?? EVERY_SLIDE[n]
      if (link) controls.setLink(link)
      else controls.shakeLink()
    },
  ])
) as TapActions

// ---------- tagged pictures ----------

/** Tags objects of a slide with one action number. Shape ids only: names can repeat in a deck. */
const tag = (slide: number, action: number, shapeIds: (number | string)[]): NudgeTarget[] =>
  shapeIds.map((id) => ({ slide, shapeId: String(id), action }))

/**
 * Pictures (and the captions printed on them) that switch a link on, by what they show.
 * The text and corner QR codes are tagged in the deck itself.
 */
const taggedPictures: NudgeTarget[] = [
  // slide 0 (how-to): the example title, picture and caption
  ...tag(0, 5, ['intro-title', 'intro-image', 'intro-caption-bg', 'intro-caption']),
  // slide 3: each photo with its caption strip → the event it shows
  ...tag(3, 6, [21, 22, 23, 24, 25, 26]), // 5월 LTE-ANN 포럼 (two photos) → its activity page
  // slide 4: the alumni lecture's text (untagged in the deck)
  ...tag(4, 6, [10, 18]), // 강한준(35기)의 초청 강연 → 선배 초청 강연
  // slide 6: the six Mini Lecture Day posters and the poster close-up with its caption
  ...tag(6, 5, [11, 12, 13, 14, 15, 16, 19, 20, 22]),
  // slide 7: the Mini Lecture Day photos and their caption
  ...tag(7, 5, [16, 31, 33, 35]),
]

export const livePresentation = {
  title: '2026 창의적 체험활동 종합보고회',
  deck: '/uploads/076c162dbd9cf946d3b134ddec2f0979243b1ccda3d71b525c0a8e9647584e8d.pptx',
  config: {
    // the link each slide starts with; null = none (grayed out)
    slideLinks: {
      '0': null,
      '1': HOME,
      '2': null,
      '3': null,
      '4': null,
      '5': HOME,
      '6': MINI_LECTURE_DAY,
      '7': MINI_LECTURE_DAY,
      '8': null,
      '9': null,
    },
    nudgeTargets: taggedPictures,
  } satisfies PresenterConfig,
}
