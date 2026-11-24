import type {
  Action,
  DeckModel,
  Fill,
  GroupElement,
  Line,
  PictureElement,
  ShapeElement,
  SlideElement,
  SlideModel,
  TableElement,
} from '../engine/model'
import { renderChart } from './chart'
import type { MediaStore } from './media'
import {
  cssImageFilter,
  effectFilter,
  imageFill,
  imageFilter,
  lineEndMarker,
  nextId,
  reflectionCss,
  shadePaint,
  strokeAttrs,
  svgEl,
  svgPaint,
} from './paint'
import { renderTextBody, type TextEnv } from './text'

export interface RenderedSlide {
  root: HTMLElement
  /** clickable actions referenced by `data-action` */
  actions: Action[]
  /** media elements by shape id */
  media: Map<string, HTMLMediaElement>
  dispose: () => void
}

export interface RenderOptions {
  /** draw master/layout objects (always true in present mode) */
  masters?: boolean
}

const px = (n: number) => `${+n.toFixed(3)}px`

export function renderSlide(slide: SlideModel, deck: DeckModel, media: MediaStore): RenderedSlide {
  const actions: Action[] = []
  const mediaEls = new Map<string, HTMLMediaElement>()
  const env: TextEnv = {
    slideNumber: slide.number,
    media,
    addAction: (a) => actions.push(a) - 1,
  }
  const root = document.createElement('div')
  root.className = 'pp-slide'
  Object.assign(root.style, {
    position: 'relative',
    width: px(deck.width),
    height: px(deck.height),
    overflow: 'hidden',
    contain: 'strict',
  } satisfies Partial<CSSStyleDeclaration>)
  root.appendChild(renderBackground(slide.background, deck, media))
  const ctx: Ctx = { env, media, mediaEls, groupFill: undefined }
  for (const el of slide.elements) {
    const node = renderElement(el, ctx)
    if (node) root.appendChild(node)
  }
  return {
    root,
    actions,
    media: mediaEls,
    dispose: () => {
      for (const m of mediaEls.values()) {
        m.pause()
        m.removeAttribute('src')
        m.load()
      }
    },
  }
}

interface Ctx {
  env: TextEnv
  media: MediaStore
  mediaEls: Map<string, HTMLMediaElement>
  groupFill?: Fill
}

function renderBackground(fill: Fill, deck: DeckModel, media: MediaStore): HTMLElement {
  const div = document.createElement('div')
  div.className = 'pp-bg'
  Object.assign(div.style, { position: 'absolute', inset: '0' })
  if (fill.type === 'solid') {
    div.style.background = fill.color
    return div
  }
  const svg = svgEl('svg', { width: deck.width, height: deck.height, viewBox: `0 0 ${deck.width} ${deck.height}` })
  Object.assign(svg.style, { position: 'absolute', inset: '0', display: 'block' })
  const defs = svgEl('defs')
  svg.appendChild(defs)
  if (fill.type === 'image') {
    const g = svgEl('g')
    imageFill(fill, g, defs, deck.width, deck.height, media)
    svg.appendChild(g)
  } else {
    const p = svgPaint(fill, defs, deck.width, deck.height)
    svg.appendChild(svgEl('rect', { width: deck.width, height: deck.height, fill: p.paint }))
  }
  div.appendChild(svg)
  return div
}

function wrapper(el: SlideElement): HTMLElement {
  const div = document.createElement('div')
  div.className = `pp-el pp-${el.kind}`
  div.dataset.shapeId = el.id
  if (el.name) div.dataset.name = el.name
  if (el.orient) div.dataset.onlyOrient = el.orient
  Object.assign(div.style, {
    position: 'absolute',
    left: px(el.x),
    top: px(el.y),
    width: px(el.w),
    height: px(el.h),
    transformOrigin: '50% 50%',
  } satisfies Partial<CSSStyleDeclaration>)
  if (el.rot) div.style.transform = `rotate(${el.rot}deg)`
  if (el.hidden) div.style.visibility = 'hidden'
  if (el.descr) div.setAttribute('aria-label', el.descr)
  return div
}

function renderElement(el: SlideElement, ctx: Ctx): HTMLElement | undefined {
  let node: HTMLElement | undefined
  switch (el.kind) {
    case 'shape':
      node = renderShape(el, ctx)
      break
    case 'picture':
      node = renderPicture(el, ctx)
      break
    case 'group':
      node = renderGroup(el, ctx)
      break
    case 'table':
      node = renderTable(el, ctx)
      break
    case 'chart': {
      node = wrapper(el)
      node.appendChild(renderChart(el.chart, el.w, el.h, ctx.media))
      break
    }
  }
  if (node && el.action && el.action.kind !== 'none') {
    node.dataset.action = String(ctx.env.addAction(el.action))
    node.style.cursor = 'pointer'
  }
  return node
}

/** Builds an SVG that draws a geometry with fill, line and effects. */
function geometrySvg(
  el: { w: number; h: number; flipH: boolean; flipV: boolean; geometry?: ShapeElement['geometry'] },
  fill: Fill,
  line: Line | undefined,
  ctx: Ctx,
  extraClip?: (g: SVGGElement, defs: SVGDefsElement, clipId: string) => void
): SVGSVGElement {
  const { w, h } = el
  const pad = Math.max(2, (line?.width ?? 0) * 6)
  const svg = svgEl('svg', {
    width: w + pad * 2,
    height: h + pad * 2,
    viewBox: `${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`,
    overflow: 'visible',
  })
  Object.assign(svg.style, { position: 'absolute', left: px(-pad), top: px(-pad), overflow: 'visible', display: 'block' })
  const defs = svgEl('defs')
  svg.appendChild(defs)
  const g = svgEl('g')
  if (el.flipH || el.flipV)
    g.setAttribute('transform', `translate(${el.flipH ? w : 0} ${el.flipV ? h : 0}) scale(${el.flipH ? -1 : 1} ${el.flipV ? -1 : 1})`)
  svg.appendChild(g)
  const paths = el.geometry?.paths ?? [{ d: `M0 0H${w}V${h}H0Z`, fill: 'norm' as const, stroke: true }]
  const effFill = fill.type === 'group' ? ctx.groupFill ?? { type: 'none' } : fill
  const painted = svgPaint(effFill, defs, w, h, ctx.media)

  if (effFill.type === 'image' || extraClip) {
    const clipId = nextId('c')
    const clip = svgEl('clipPath', { id: clipId })
    for (const p of paths) if (p.fill !== 'none') clip.appendChild(svgEl('path', { d: p.d }))
    defs.appendChild(clip)
    const ig = svgEl('g', { 'clip-path': `url(#${clipId})` })
    if (effFill.type === 'image') imageFill(effFill, ig, defs, w, h, ctx.media)
    extraClip?.(ig, defs, clipId)
    g.appendChild(ig)
  }
  for (const p of paths) {
    const attrs: Record<string, string | number> = { d: p.d }
    if (p.fill !== 'none' && effFill.type !== 'image' && !extraClip) {
      attrs.fill = p.fill === 'norm' ? painted.paint : shadePaint(painted.paint, p.fill)
    } else attrs.fill = 'none'
    if (line && p.stroke && line.fill.type !== 'none') {
      Object.assign(attrs, strokeAttrs(line, defs, w, h))
      const color = line.fill.type === 'solid' ? line.fill.color : 'rgb(0,0,0)'
      if (line.head) attrs['marker-start'] = lineEndMarker(line.head, color, defs, true)
      if (line.tail) attrs['marker-end'] = lineEndMarker(line.tail, color, defs, false)
    }
    if (attrs.fill === 'none' && !attrs.stroke) continue
    g.appendChild(svgEl('path', attrs))
  }
  return svg
}

function applyEffects(node: HTMLElement, target: Element, fx: ShapeElement['effects']) {
  const filter = effectFilter(fx)
  if (filter) (target as HTMLElement).style.filter = filter
  const refl = reflectionCss(fx)
  if (refl) node.style.setProperty('-webkit-box-reflect', refl)
}

function renderShape(el: ShapeElement, ctx: Ctx): HTMLElement {
  const node = wrapper(el)
  const hasPaint = el.fill.type !== 'none' || el.line
  if (hasPaint) {
    const svg = geometrySvg(el, el.fill, el.line, ctx)
    applyEffects(node, svg, el.effects)
    node.appendChild(svg)
  }
  if (el.text && el.text.paragraphs.some((p) => p.runs.length || p.bullet.type !== 'none')) {
    const tr = el.geometry?.textRect ?? { l: 0, t: 0, r: el.w, b: el.h }
    const text = renderTextBody(el.text, tr, ctx.env, { h: el.flipH, v: el.flipV }, el.w, el.h)
    if (!hasPaint && (el.effects.shadow || el.effects.glow)) applyEffects(node, text, el.effects)
    node.appendChild(text)
  }
  return node
}

function renderPicture(el: PictureElement, ctx: Ctx): HTMLElement {
  const node = wrapper(el)
  const media = ctx.media
  const displayable = media.displayable(el.src)
  if (el.geometry || el.tile || el.fill.type !== 'none') {
    // clipped or filled picture: draw it inside the geometry
    const svg = geometrySvg(el, el.fill.type !== 'none' ? el.fill : { type: 'none' }, el.line, ctx, (g, defs) => {
      if (!el.src || !displayable) return
      const href = media.url(el.src)
      if (!href) return
      const c = el.crop
      const iw = el.w / Math.max(0.001, 1 - c.l - c.r)
      const ih = el.h / Math.max(0.001, 1 - c.t - c.b)
      g.appendChild(
        svgEl('image', {
          href,
          x: -c.l * iw,
          y: -c.t * ih,
          width: iw,
          height: ih,
          preserveAspectRatio: 'none',
          filter: imageFilter(el.imageEffects, defs),
          opacity: el.imageEffects.alpha,
        })
      )
    })
    applyEffects(node, svg, el.effects)
    node.appendChild(svg)
  } else {
    const frame = document.createElement('div')
    Object.assign(frame.style, { position: 'absolute', inset: '0', overflow: 'hidden' })
    if (el.flipH || el.flipV) frame.style.transform = `scale(${el.flipH ? -1 : 1}, ${el.flipV ? -1 : 1})`
    if (el.src && displayable) {
      const img = document.createElement('img')
      const c = el.crop
      const iw = 100 / Math.max(0.001, 1 - c.l - c.r)
      const ih = 100 / Math.max(0.001, 1 - c.t - c.b)
      Object.assign(img.style, {
        position: 'absolute',
        left: `${-c.l * iw}%`,
        top: `${-c.t * ih}%`,
        width: `${iw}%`,
        height: `${ih}%`,
        maxWidth: 'none',
        filter: cssImageFilter(el.imageEffects),
        opacity: el.imageEffects.alpha !== undefined ? String(el.imageEffects.alpha) : '',
        userSelect: 'none',
        pointerEvents: 'none',
      } satisfies Partial<CSSStyleDeclaration>)
      img.alt = el.descr ?? ''
      img.draggable = false
      img.decoding = 'async'
      if (el.imageEffects.colorKey) media.colorKeyed(el.src, el.imageEffects.colorKey).then((u) => u && (img.src = u))
      else img.src = media.url(el.src) ?? ''
      frame.appendChild(img)
    } else if (el.src) {
      frame.appendChild(unsupportedImage())
    }
    applyEffects(node, frame, el.effects)
    node.appendChild(frame)
    if (el.line) node.appendChild(geometrySvg(el, { type: 'none' }, el.line, ctx))
  }
  if (el.media) attachMedia(node, el, ctx)
  return node
}

function unsupportedImage(): HTMLElement {
  // EMF/WMF/TIFF: browsers cannot draw these formats
  const d = document.createElement('div')
  Object.assign(d.style, {
    position: 'absolute',
    inset: '0',
    background: 'repeating-linear-gradient(45deg, rgba(0,0,0,.04) 0 6px, transparent 6px 12px)',
    outline: '1px dashed rgba(0,0,0,.2)',
  })
  d.title = 'This image format cannot be shown in a browser.'
  return d
}

function attachMedia(node: HTMLElement, el: PictureElement, ctx: Ctx) {
  const info = el.media!
  const src = info.src ? ctx.media.url(info.src) : undefined
  if (!src) return // linked online media is not played: it would load files from another host
  const m = document.createElement(info.kind === 'audio' ? 'audio' : 'video') as HTMLMediaElement
  m.src = src
  m.preload = 'metadata'
  m.loop = info.loop
  m.dataset.trimStart = String(info.trimStart)
  if (m instanceof HTMLVideoElement) {
    m.playsInline = true
    m.setAttribute('playsinline', '')
    const poster = el.src && ctx.media.displayable(el.src) ? ctx.media.url(el.src) : undefined
    if (poster) m.poster = poster
    Object.assign(m.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'fill', background: 'transparent' })
  } else {
    m.style.display = 'none'
  }
  m.addEventListener('loadedmetadata', () => {
    if (info.trimStart) m.currentTime = info.trimStart / 1000
  })
  if (info.trimEnd) {
    m.addEventListener('timeupdate', () => {
      if (m.duration && m.currentTime >= m.duration - info.trimEnd / 1000) m.pause()
    })
  }
  node.dataset.media = info.kind
  node.appendChild(m)
  ctx.mediaEls.set(el.id, m)
}

function renderGroup(el: GroupElement, ctx: Ctx): HTMLElement {
  const node = wrapper(el)
  if (el.flipH || el.flipV) {
    const t = node.style.transform
    node.style.transform = `${t} scale(${el.flipH ? -1 : 1}, ${el.flipV ? -1 : 1})`.trim()
  }
  const filter = effectFilter(el.effects)
  if (filter) node.style.filter = filter
  const inner: Ctx = { ...ctx, groupFill: el.fill.type === 'group' ? ctx.groupFill : el.fill }
  for (const child of el.children) {
    const c = renderElement(child, inner)
    if (c) node.appendChild(c)
  }
  return node
}

function renderTable(el: TableElement, ctx: Ctx): HTMLElement {
  const node = wrapper(el)
  const colX = [0]
  for (const w of el.columns) colX.push(colX[colX.length - 1] + w)
  const rowY = [0]
  for (const r of el.rows) rowY.push(rowY[rowY.length - 1] + r.h)
  const svg = svgEl('svg', { width: el.w, height: el.h, overflow: 'visible' })
  Object.assign(svg.style, { position: 'absolute', left: '0', top: '0', overflow: 'visible', pointerEvents: 'none' })
  const defs = svgEl('defs')
  svg.appendChild(defs)
  const fills = svgEl('g')
  const lines = svgEl('g')
  svg.appendChild(fills)
  const cellsLayer = document.createElement('div')
  Object.assign(cellsLayer.style, { position: 'absolute', inset: '0' })

  el.rows.forEach((row, r) => {
    row.cells.forEach((cell, c) => {
      if (cell.hMerge || cell.vMerge) return
      const x0 = colX[c] ?? 0
      const x1 = colX[Math.min(colX.length - 1, c + cell.gridSpan)] ?? x0
      const y0 = rowY[r] ?? 0
      const y1 = rowY[Math.min(rowY.length - 1, r + cell.rowSpan)] ?? y0
      const w = x1 - x0
      const h = y1 - y0
      if (cell.fill.type !== 'none') {
        const g = svgEl('g', { transform: `translate(${x0} ${y0})` })
        if (cell.fill.type === 'image') imageFill(cell.fill, g, defs, w, h, ctx.media)
        else g.appendChild(svgEl('rect', { width: w, height: h, fill: svgPaint(cell.fill, defs, w, h).paint }))
        fills.appendChild(g)
      }
      const edge = (line: Line | undefined, xa: number, ya: number, xb: number, yb: number) => {
        if (!line || line.fill.type === 'none') return
        lines.appendChild(svgEl('line', { x1: xa, y1: ya, x2: xb, y2: yb, ...strokeAttrs({ ...line, cap: 'square' }, defs, el.w, el.h) }))
      }
      edge(cell.borders.t, x0, y0, x1, y0)
      edge(cell.borders.b, x0, y1, x1, y1)
      edge(cell.borders.l, x0, y0, x0, y1)
      edge(cell.borders.r, x1, y0, x1, y1)
      edge(cell.borders.tl2br, x0, y0, x1, y1)
      edge(cell.borders.bl2tr, x0, y1, x1, y0)
      if (cell.text) {
        const holder = document.createElement('div')
        Object.assign(holder.style, { position: 'absolute', left: px(x0), top: px(y0), width: px(w), height: px(h) })
        holder.appendChild(renderTextBody(cell.text, { l: 0, t: 0, r: w, b: h }, ctx.env, { h: false, v: false }, w, h))
        cellsLayer.appendChild(holder)
      }
    })
  })
  node.appendChild(svg)
  node.appendChild(cellsLayer)
  const lineSvg = svgEl('svg', { width: el.w, height: el.h, overflow: 'visible' })
  Object.assign(lineSvg.style, { position: 'absolute', left: '0', top: '0', overflow: 'visible', pointerEvents: 'none' })
  lineSvg.appendChild(lines)
  node.appendChild(lineSvg)
  return node
}
