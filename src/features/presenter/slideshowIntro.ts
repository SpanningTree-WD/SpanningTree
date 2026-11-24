import type { DeckModel, Line, Paragraph, PictureElement, RunProps, ShapeElement, SlideElement, SlideModel, TextBody } from './engine/model'

/**
 * Slide 0 of /slideshow-test: a how-to slide built in code and put in front of
 * the deck by the presenter (the .pptx is not changed). It explains tapping and
 * the link, and differs by orientation: landscape points an arrow at the link
 * circle, portrait refers to the link text under the controls.
 *
 * The example title and image are tagged in slideshowTest.ts (action 11), so
 * tapping them really switches the link on.
 */

const INK = 'rgb(23, 23, 23)'
const ACCENT = 'rgb(142, 32, 54)' // the deck's maroon
const FONT = { latin: 'IBM Plex Sans KR', ea: 'IBM Plex Sans KR' }

function run(text: string, size: number, color: string, bold = false): RunProps & { text: string } {
  return {
    text,
    size,
    bold,
    italic: false,
    underline: 'none',
    strike: 'noStrike',
    baseline: 0,
    caps: 'none',
    spacing: 0,
    fill: { type: 'solid', color },
    font: FONT,
  }
}

/** A text box body: one paragraph per line. */
function body(lines: string[], size: number, color: string, opts: { bold?: boolean; align?: Paragraph['align']; anchor?: TextBody['anchor']; lineSpacing?: number } = {}): TextBody {
  return {
    insets: { l: 0, t: 0, r: 0, b: 0 },
    anchor: opts.anchor ?? 't',
    anchorCtr: false,
    wrap: true,
    vert: 'horz',
    rot: 0,
    upright: false,
    autofit: { type: 'none', fontScale: 1, lnSpcReduction: 0 },
    columns: { count: 1, spacing: 0 },
    paragraphs: lines.map((line, index) => {
      const { text, ...props } = run(line, size, color, opts.bold)
      return {
        align: opts.align ?? 'l',
        level: 0,
        marL: 0,
        indent: 0,
        lineSpacing: { pct: opts.lineSpacing ?? 1.15 },
        spaceBefore: { pts: 0 },
        spaceAfter: { pts: 0 },
        bullet: { type: 'none' },
        rtl: false,
        defTab: 72,
        tabs: [],
        runs: [{ kind: 'text', text, props }],
        endProps: props,
        fontAlign: 'auto',
        index,
      }
    }),
  }
}

function textBox(id: string, x: number, y: number, w: number, h: number, text: TextBody, extra: Partial<ShapeElement> = {}): ShapeElement {
  return {
    kind: 'shape',
    id,
    name: id,
    x,
    y,
    w,
    h,
    rot: 0,
    flipH: false,
    flipV: false,
    hidden: false,
    fill: { type: 'none' },
    effects: {},
    connector: false,
    text,
    ...extra,
  }
}

const rule = (id: string, x: number, y: number, w: number): ShapeElement => ({
  ...textBox(id, x, y, w, 1.5, body([], 1, INK)),
  text: undefined,
  fill: { type: 'solid', color: 'rgb(214, 214, 214)' },
})

const arrowLine: Line = {
  fill: { type: 'solid', color: ACCENT },
  width: 3,
  dash: 'solid',
  cap: 'round',
  join: 'round',
  compound: 'sng',
  tail: { type: 'triangle', w: 'med', len: 'med' },
}

/** Builds slide 0. `photo` is an image already in the deck, reused as the example picture. */
function introSlide(deck: DeckModel, photo: PictureElement | undefined): SlideModel {
  const H = deck.height
  const elements: SlideElement[] = [
    textBox('intro-eyebrow', 60, 44, 520, 26, body(['슬라이드 사용법'], 16, ACCENT, { bold: true })),
    // the example title: tapping it switches the link on
    textBox('intro-title', 60, 84, 430, 120, body(['이런 제목이나 사진을 누르면', '링크가 켜집니다'], 30, INK, { bold: true, lineSpacing: 1.1 })),
    rule('intro-rule', 60, 222, 420),
    // how to open the link: depends on where the link sits in this orientation
    textBox(
      'intro-howto-landscape',
      60,
      242,
      420,
      110,
      body(['켜진 링크는 왼쪽 아래의', '동그라미 버튼을 눌러 열 수 있습니다.'], 19, INK),
      { orient: 'landscape' }
    ),
    textBox(
      'intro-howto-portrait',
      60,
      242,
      420,
      110,
      body(['켜진 링크는 슬라이드 아래에', '글자로 나타나며, 눌러서 열 수 있습니다.'], 19, INK),
      { orient: 'portrait' }
    ),
  ]

  // the example image, with a caption bar like the deck's photos
  const imgX = 520
  const imgY = 92
  const imgW = 380
  const imgH = 304
  if (photo?.src) {
    elements.push({
      ...photo,
      id: 'intro-image',
      name: 'intro-image',
      x: imgX,
      y: imgY,
      w: imgW,
      h: imgH,
      rot: 0,
      flipH: false,
      flipV: false,
      hidden: false,
      action: undefined,
      media: undefined,
    })
  } else {
    elements.push({ ...textBox('intro-image', imgX, imgY, imgW, imgH, body([], 1, INK)), text: undefined, fill: { type: 'solid', color: 'rgb(230, 230, 230)' } })
  }
  elements.push(
    { ...textBox('intro-caption-bg', imgX, imgY + imgH + 6, imgW, 40, body([], 1, INK)), text: undefined, fill: { type: 'solid', color: 'rgb(23, 23, 23)' } },
    textBox('intro-caption', imgX + 14, imgY + imgH + 6, imgW - 28, 40, body(['이런 사진을 눌러도 링크가 켜집니다'], 15, 'rgb(250, 250, 250)', { anchor: 'ctr' }))
  )

  // landscape only: an arrow from under the explanation, through the free space below it,
  // ending level with the link circle (just left of the slide, near its bottom) and pointing at it
  elements.push({
    kind: 'shape',
    id: 'intro-arrow',
    name: 'intro-arrow',
    x: 0,
    y: 320,
    w: 260,
    h: H - 320,
    rot: 0,
    flipH: false,
    flipV: false,
    hidden: false,
    orient: 'landscape',
    geometry: {
      paths: [{ d: 'M200 18 C200 120 130 168 14 168', fill: 'none', stroke: true }],
      textRect: { l: 0, t: 0, r: 260, b: H - 320 },
    },
    fill: { type: 'none' },
    line: arrowLine,
    effects: {},
    connector: true,
  })

  return {
    index: 0,
    number: 0,
    hidden: false,
    background: { type: 'solid', color: 'rgb(255, 255, 255)' },
    elements,
    timing: { steps: [], interactive: [], initiallyHidden: [] },
    advanceOnClick: true,
    partName: 'code:slideshow-intro',
  }
}

/** Puts the how-to slide in front of the deck (for SlidePresenter's prepareDeck). */
export function withIntroSlide(deck: DeckModel): DeckModel {
  // reuse the deck's 3월 poster photo (slide 3) as the example image
  const photo = deck.slides
    .find((s) => s.number === 3)
    ?.elements.find((e): e is PictureElement => e.kind === 'picture' && e.name === 'forum-photo-mar')
  return { ...deck, slides: [introSlide(deck, photo), ...deck.slides] }
}
