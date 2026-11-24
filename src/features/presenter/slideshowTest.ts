import type { NudgeTarget, PresenterConfig, PresenterLink } from './config'

/**
 * The hidden test page at /slideshow-test (not linked anywhere, not indexed).
 *
 * To find object ids: run `npm run dev`, open http://localhost:5173/slideshow-test?pick,
 * click objects on the slides and copy the JSON shown under the slide.
 * Each target's `action` is its action number (omitted = 0, shake the link);
 * the functions for 4 and up are under 'slideshow-test' in pageActions.ts.
 * Full guide: docs/PRESENTER_ACTIONS.md
 */

/** Pages the site does not have yet go to the hidden /redirect-test page, which shows their title. */
const placeholder = (title: string): PresenterLink => ({ text: title, href: `/redirect-test?title=${encodeURIComponent(title)}` })

/** Pages on the live site, or placeholders for the ones that do not exist yet. */
export const testLinks = {
  basicLecture: placeholder('학부 수학 기초 강연'),
  lteAnnForum: placeholder('Spanning Tree – LTE-ANN 인공지능 포럼'),
  ksaTheoremForum: placeholder('Spanning Tree – KSA Theorem 수학 포럼'),
  quantasForum: placeholder('Spanning Tree – Quantas 수학/물리 포럼'),
  abelRuffini: placeholder('Abel–Ruffini'),
  home: { text: 'spanningtree-math.web.app', href: '/' },
  alumniLecture: { text: '선배 초청 강연', href: '/activities/activities-14ec4720-92c2-48eb-9c33-c7043ae2220d' },
  miniLectureDay: { text: 'Mini Lecture Day', href: '/activities/activities-22257934-e41c-4c71-acac-f1988635f843' },
  example: placeholder('예시 링크'),
} satisfies Record<string, PresenterLink>

/** Objects that share one action number. */
const tag = (slide: number, action: number, shapeIds: string[]): NudgeTarget[] =>
  shapeIds.map((shapeId) => ({ slide, shapeId, ...(action ? { action } : {}) }))

export const slideshowTest = {
  title: '2026 스패닝트리 창의적 체험활동 종합보고회',
  deck: '/uploads/cc2ce4921c162e2aa2a9b6ab5254cd02962735fe30902667759b284a98adad10.pptx',
  config: {
    // no deck-wide link: every slide is grayed out unless listed here
    slideLinks: {
      '6': testLinks.miniLectureDay,
      '7': testLinks.miniLectureDay,
    },
    nudgeTargets: [
      // slide 0 (how-to, built in slideshowIntro.ts): the example title and picture switch the link on
      ...tag(0, 11, ['intro-title', 'intro-image', 'intro-caption-bg', 'intro-caption']),
      // slide 3: each event's title + body, and its photo + caption, set the link to that event
      ...tag(3, 4, ['4', '5', '18', '19', '20']), // 3월 학부 수학 기초 강연
      ...tag(3, 5, ['8', '9', '21', '22', '23', '24', '25', '26']), // 5월 LTE-ANN 포럼 (two photos)
      ...tag(3, 6, ['12', '13', '27', '28', '29']), // 7월 KSA Theorem 포럼
      ...tag(3, 7, ['16', '17', '30', '31', '32']), // 7월 Quantas 포럼
      // slide 4
      ...tag(4, 8, ['2', '3', '4', '11', '12', '13', '14', '15', '16']), // 멘토·멘티 + photos → Abel–Ruffini
      ...tag(4, 9, ['6', '7']), // 동아리 웹사이트 → home page
      ...tag(4, 10, ['10', '18']), // 졸업한 선배의 초청 강연
      // slides 6 and 7: the title and the pictures shake the Mini Lecture Day link
      ...tag(6, 0, ['2', '11', '12', '13', '14', '15', '16']),
      ...tag(7, 0, ['17', '11', '12', '13', '14', '15', '16', '31', '33', '35']),
    ],
  } satisfies PresenterConfig,
}
