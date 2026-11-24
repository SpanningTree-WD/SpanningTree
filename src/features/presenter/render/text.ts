import type { Action, Bullet, Paragraph, Rect, RunProps, TextBody, TextRun } from '../engine/model'
import { fontStack } from './fonts'
import type { MediaStore } from './media'

export interface TextEnv {
  slideNumber: number
  media: MediaStore
  /** registers a clickable action, returns its index for `data-action` */
  addAction: (a: Action) => number
}

const LINE = 1.2 // PowerPoint's single line spacing relative to the font size

const px = (n: number) => `${+n.toFixed(3)}px`
/** font-size scaled by the shrink-to-fit factor of the containing text box */
const fs = (n: number) => `calc(${+n.toFixed(3)}px * var(--pp-fs, 1))`

/**
 * Renders a text body into an absolutely positioned box.
 * @param rect text rectangle inside the shape (already inset by the geometry's text rect)
 */
export function renderTextBody(body: TextBody, rect: Rect, env: TextEnv, flip: { h: boolean; v: boolean }, w: number, h: number): HTMLElement {
  // text never mirrors: flip the box position instead, and turn the text upside down for flipV
  let { l, t, r, b } = rect
  if (flip.h) [l, r] = [w - r, w - l]
  if (flip.v) [t, b] = [h - b, h - t]
  const box = document.createElement('div')
  box.className = 'pp-text'
  const ins = body.insets
  const vertical = body.vert !== 'horz'
  Object.assign(box.style, {
    position: 'absolute',
    left: px(l),
    top: px(t),
    width: px(Math.max(0, r - l)),
    height: px(Math.max(0, b - t)),
    padding: `${px(ins.t)} ${px(ins.r)} ${px(ins.b)} ${px(ins.l)}`,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: body.anchor === 'ctr' ? 'center' : body.anchor === 'b' ? 'flex-end' : body.anchor === 'just' || body.anchor === 'dist' ? 'space-between' : 'flex-start',
    alignItems: body.anchorCtr ? 'center' : 'stretch',
    overflow: 'visible',
    pointerEvents: 'none',
  } satisfies Partial<CSSStyleDeclaration>)
  const rot = (body.rot || 0) + (flip.v ? 180 : 0)
  if (rot) box.style.transform = `rotate(${rot}deg)`
  if (vertical) applyVertical(box, body.vert)
  if (body.autofit.type === 'norm') box.dataset.autofit = 'norm'
  box.style.setProperty('--pp-fs', String(body.autofit.fontScale || 1))

  const content = document.createElement('div')
  content.className = 'pp-text-content'
  if (body.columns.count > 1) {
    Object.assign(content.style, { columnCount: String(body.columns.count), columnGap: px(body.columns.spacing), columnFill: 'auto', height: '100%' })
  }
  if (!body.wrap) {
    Object.assign(content.style, { display: 'flex', flexDirection: 'column', alignItems: 'stretch', width: 'max-content', minWidth: '100%' })
    // keep the text anchored like PowerPoint when it is wider than the box
    const align = body.paragraphs[0]?.align
    content.style.alignSelf = align === 'ctr' ? 'center' : align === 'r' ? 'flex-end' : 'flex-start'
  }
  if (body.anchor === 'just' || body.anchor === 'dist') {
    Object.assign(content.style, { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: '1' })
  }
  const reduction = body.autofit.lnSpcReduction || 0
  body.paragraphs.forEach((p, i) => content.appendChild(renderParagraph(p, i === 0, env, reduction, body.wrap)))
  box.appendChild(content)
  return box
}

function applyVertical(box: HTMLElement, vert: TextBody['vert']) {
  switch (vert) {
    case 'vert':
      box.style.writingMode = 'vertical-rl'
      box.style.textOrientation = 'sideways'
      break
    case 'vert270':
      box.style.writingMode = 'sideways-lr'
      // browsers without sideways-lr: rotate a vertical-rl box
      if (!CSS.supports('writing-mode', 'sideways-lr')) {
        box.style.writingMode = 'vertical-rl'
        box.style.transform = `${box.style.transform} rotate(180deg)`.trim()
      }
      break
    case 'eaVert':
    case 'mongolianVert':
      box.style.writingMode = 'vertical-rl'
      box.style.textOrientation = 'mixed'
      break
    case 'wordArtVert':
    case 'wordArtVertRtl':
      box.style.writingMode = vert === 'wordArtVert' ? 'vertical-lr' : 'vertical-rl'
      box.style.textOrientation = 'upright'
      break
    default:
      break
  }
  box.style.flexDirection = 'row'
}

function firstProps(p: Paragraph): RunProps {
  return p.runs.find((r) => r.kind !== 'break')?.props ?? p.endProps
}

function lineHeight(p: Paragraph, reduction: number): string {
  if (p.lineSpacing.pts !== undefined) return fs(p.lineSpacing.pts)
  return String(Math.max(0.1, ((p.lineSpacing.pct ?? 1) - reduction) * LINE))
}

function spaceValue(s: Paragraph['spaceBefore'], size: number): number {
  if (s.pts !== undefined) return s.pts
  if (s.pct !== undefined) return s.pct * size * LINE
  return 0
}

function renderParagraph(p: Paragraph, first: boolean, env: TextEnv, reduction: number, wrap: boolean): HTMLElement {
  const el = document.createElement('div')
  el.className = 'pp-p'
  el.dataset.para = String(p.index)
  const lead = firstProps(p)
  const maxSize = Math.max(lead.size, ...p.runs.map((r) => r.props.size))
  const align = { l: 'left', ctr: 'center', r: 'right', just: 'justify', dist: 'justify', justLow: 'justify', thaiDist: 'justify' }[p.align] ?? 'left'
  Object.assign(el.style, {
    margin: '0',
    textAlign: align,
    textAlignLast: p.align === 'dist' ? 'justify' : '',
    paddingLeft: fs(Math.max(0, p.marL)),
    textIndent: fs(p.indent),
    lineHeight: lineHeight(p, reduction),
    fontSize: fs(maxSize),
    whiteSpace: wrap ? 'pre-wrap' : 'pre',
    wordBreak: 'keep-all',
    overflowWrap: 'break-word',
    direction: p.rtl ? 'rtl' : 'ltr',
    tabSize: String(Math.max(1, p.defTab)) + 'px',
  } satisfies Partial<CSSStyleDeclaration>)
  const before = first ? 0 : spaceValue(p.spaceBefore, lead.size)
  const after = spaceValue(p.spaceAfter, lead.size)
  if (before) el.style.marginTop = fs(before)
  if (after) el.style.marginBottom = fs(after)
  if (p.bullet.type !== 'none') el.appendChild(renderBullet(p.bullet, lead, p, env))

  const hasContent = p.runs.some((r) => r.kind === 'break' || (r.kind === 'text' ? r.text.length > 0 : true))
  for (const run of p.runs) el.appendChild(renderRun(run, env))
  if (!hasContent || p.runs[p.runs.length - 1]?.kind === 'break') {
    // empty line keeps the height of its end mark
    const s = document.createElement('span')
    s.textContent = '​'
    applyRunStyle(s, p.endProps)
    el.appendChild(s)
  }
  return el
}

function renderBullet(b: Bullet, lead: RunProps, p: Paragraph, env: TextEnv): HTMLElement {
  const s = document.createElement('span')
  s.className = 'pp-bu'
  const size = b.type !== 'none' && b.size?.pts ? b.size.pts : lead.size * (b.type !== 'none' && b.size?.pct ? b.size.pct : 1)
  const gap = p.indent < 0 ? -p.indent : 0
  Object.assign(s.style, {
    display: 'inline-block',
    minWidth: fs(gap),
    textIndent: '0',
    whiteSpace: 'pre',
    verticalAlign: 'baseline',
  } satisfies Partial<CSSStyleDeclaration>)
  if (b.type === 'image') {
    const img = document.createElement('img')
    img.src = env.media.url(b.src) ?? ''
    img.alt = ''
    Object.assign(img.style, { height: fs(size), width: 'auto', verticalAlign: 'middle' })
    s.appendChild(img)
    return s
  }
  if (b.type === 'none') return s
  const text = b.type === 'char' ? b.char : b.text
  const inner = document.createElement('span')
  inner.textContent = text + (gap ? '' : ' ')
  const font = b.font ? fontStack({ font: { latin: b.font, ea: b.font } }) : fontStack(lead)
  Object.assign(inner.style, {
    fontFamily: font.family,
    fontSize: fs(size),
    color: b.color ?? (lead.fill.type === 'solid' ? lead.fill.color : 'inherit'),
    fontWeight: b.type === 'num' && lead.bold ? '700' : '400',
  } satisfies Partial<CSSStyleDeclaration>)
  s.appendChild(inner)
  return s
}

function renderRun(run: TextRun, env: TextEnv): Node {
  if (run.kind === 'break') {
    const frag = document.createDocumentFragment()
    // a styled zero-width space keeps the break's font size in the line height
    const s = document.createElement('span')
    s.textContent = '​'
    applyRunStyle(s, run.props)
    frag.appendChild(s)
    frag.appendChild(document.createElement('br'))
    return frag
  }
  const s = document.createElement('span')
  let text = run.text
  if (run.kind === 'field') text = fieldText(run.field, run.text, env)
  s.textContent = text
  applyRunStyle(s, run.props)
  if (run.action && run.action.kind !== 'none') {
    s.dataset.action = String(env.addAction(run.action))
    s.style.cursor = 'pointer'
    s.style.pointerEvents = 'auto'
  }
  return s
}

function fieldText(field: string, cached: string, env: TextEnv): string {
  if (field === 'slidenum') return String(env.slideNumber)
  if (field.startsWith('datetime')) {
    const d = new Date()
    const n = Number(field.slice(8) || 1)
    const lang = 'ko-KR'
    const formats: Record<number, Intl.DateTimeFormatOptions> = {
      1: { year: 'numeric', month: 'numeric', day: 'numeric' },
      2: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
      3: { day: 'numeric', month: 'long', year: 'numeric' },
      4: { year: 'numeric', month: 'long', day: 'numeric' },
      10: { hour: 'numeric', minute: '2-digit' },
      11: { hour: 'numeric', minute: '2-digit', second: '2-digit' },
      12: { hour: 'numeric', minute: '2-digit', hour12: true },
      13: { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true },
    }
    return d.toLocaleString(lang, formats[n] ?? formats[1])
  }
  return cached
}

export function applyRunStyle(s: HTMLElement, p: RunProps) {
  const font = fontStack(p)
  const shifted = p.baseline !== 0
  const size = shifted ? p.size * 0.67 : p.size
  const st = s.style
  st.fontFamily = font.family
  st.fontSize = fs(size)
  st.fontWeight = String(font.weight ?? (p.bold ? 700 : 400))
  st.fontStyle = p.italic ? 'italic' : 'normal'
  if (shifted) st.verticalAlign = fs((p.baseline / 100) * p.size)
  if (p.caps === 'all') st.textTransform = 'uppercase'
  else if (p.caps === 'small') st.fontVariant = 'small-caps'
  if (p.spacing) st.letterSpacing = fs(p.spacing)
  const deco: string[] = []
  if (p.underline && p.underline !== 'none') deco.push('underline')
  if (p.strike !== 'noStrike') deco.push('line-through')
  if (deco.length) {
    st.textDecorationLine = deco.join(' ')
    if (p.strike === 'dblStrike' || p.underline.startsWith('dbl')) st.textDecorationStyle = 'double'
    else if (/dot/i.test(p.underline)) st.textDecorationStyle = 'dotted'
    else if (/dash/i.test(p.underline)) st.textDecorationStyle = 'dashed'
    else if (/wavy/i.test(p.underline)) st.textDecorationStyle = 'wavy'
    if (/heavy|Heavy/.test(p.underline)) st.textDecorationThickness = '0.12em'
    if (p.underlineColor) st.textDecorationColor = p.underlineColor
    st.textUnderlineOffset = '0.12em'
  }
  switch (p.fill.type) {
    case 'solid':
      st.color = p.fill.color
      break
    case 'gradient': {
      const stops = p.fill.stops.map((g) => `${g.color} ${(g.pos * 100).toFixed(1)}%`).join(', ')
      const bg = p.fill.kind === 'linear' ? `linear-gradient(${p.fill.angle + 90}deg, ${stops})` : `radial-gradient(circle, ${stops})`
      st.backgroundImage = bg
      st.setProperty('-webkit-background-clip', 'text')
      st.backgroundClip = 'text'
      st.color = 'transparent'
      break
    }
    case 'none':
      st.color = 'transparent'
      break
    case 'image':
    case 'pattern':
    case 'group':
      st.color = 'rgb(0, 0, 0)'
      break
  }
  if (p.highlight) st.backgroundColor = p.highlight
  if (p.outline && p.outline.fill.type === 'solid') {
    st.setProperty('-webkit-text-stroke', `${px(Math.max(0.25, p.outline.width))} ${p.outline.fill.color}`)
    st.setProperty('paint-order', 'stroke fill')
  }
  const shadows: string[] = []
  if (p.shadow) {
    const a = (p.shadow.dir * Math.PI) / 180
    shadows.push(`${px(Math.cos(a) * p.shadow.dist)} ${px(Math.sin(a) * p.shadow.dist)} ${px(p.shadow.blur / 2)} ${p.shadow.color}`)
  }
  if (p.glow) shadows.push(`0 0 ${px(p.glow.radius)} ${p.glow.color}`, `0 0 ${px(p.glow.radius / 2)} ${p.glow.color}`)
  if (shadows.length) st.textShadow = shadows.join(', ')
  if (p.lang) s.lang = p.lang
}

/**
 * Shrinks text in "shrink text on overflow" boxes until it fits, because the
 * substitute fonts may be slightly larger than the deck's original fonts.
 * Must run after the slide is in the document.
 */
export function fitText(root: HTMLElement) {
  for (const box of root.querySelectorAll<HTMLElement>('.pp-text[data-autofit="norm"]')) {
    const content = box.firstElementChild as HTMLElement | null
    if (!content) continue
    const style = getComputedStyle(box)
    const avail = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
    let scale = Number(box.style.getPropertyValue('--pp-fs')) || 1
    for (let i = 0; i < 12 && content.scrollHeight > avail + 1 && scale > 0.25; i++) {
      scale *= 0.94
      box.style.setProperty('--pp-fs', scale.toFixed(4))
    }
  }
}
