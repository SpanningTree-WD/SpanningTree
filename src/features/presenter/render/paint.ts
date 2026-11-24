import { parseCss } from '../engine/color'
import type { Effects, Fill, ImageEffects, Line, LineEnd } from '../engine/model'
import type { MediaStore } from './media'

export const SVG_NS = 'http://www.w3.org/2000/svg'

let uid = 0
export const nextId = (p = 'pp') => `${p}${(++uid).toString(36)}`

export function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number | undefined> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, String(v))
  return el
}

export interface Painted {
  /** value for the SVG `fill` / `stroke` attribute */
  paint: string
  opacity?: number
}

/**
 * Converts a model fill to an SVG paint, adding gradient/pattern definitions to `defs`.
 * Image fills return `none` here; callers draw them with `imageFill`.
 */
export function svgPaint(fill: Fill, defs: SVGDefsElement, w: number, h: number, media?: MediaStore): Painted {
  switch (fill.type) {
    case 'none':
    case 'group':
      return { paint: 'none' }
    case 'solid':
      return { paint: fill.color }
    case 'gradient': {
      const id = nextId('g')
      if (fill.kind === 'linear') {
        // DrawingML angle: clockwise from +x; the gradient spans the box like CSS linear-gradient
        const a = (fill.angle * Math.PI) / 180
        const dx = Math.cos(a)
        const dy = Math.sin(a)
        const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2
        const g = svgEl('linearGradient', {
          id,
          gradientUnits: 'userSpaceOnUse',
          x1: w / 2 - dx * half,
          y1: h / 2 - dy * half,
          x2: w / 2 + dx * half,
          y2: h / 2 + dy * half,
        })
        stops(g, fill.stops)
        defs.appendChild(g)
      } else {
        const f = fill.focus
        const cx = w * ((f.l + (1 - f.r)) / 2)
        const cy = h * ((f.t + (1 - f.b)) / 2)
        const corners = [
          [0, 0],
          [w, 0],
          [0, h],
          [w, h],
        ]
        const r = Math.max(...corners.map(([x, y]) => Math.hypot(x - cx, y - cy))) * (fill.kind === 'circle' ? 1 : 0.85)
        const g = svgEl('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx, cy, r, fx: cx, fy: cy })
        // path gradients start at the focus rectangle (pos 0) and end at the edge (pos 1)
        stops(g, fill.stops)
        defs.appendChild(g)
      }
      return { paint: `url(#${id})` }
    }
    case 'pattern':
      return { paint: `url(#${pattern(fill.preset, fill.fg, fill.bg, defs)})` }
    case 'image':
      void media
      return { paint: 'none' }
  }
}

function stops(g: SVGElement, list: { pos: number; color: string }[]) {
  if (!list.length) list = [{ pos: 0, color: 'rgb(0,0,0)' }]
  for (const s of list) {
    const c = parseCss(s.color)
    g.appendChild(svgEl('stop', { offset: Math.max(0, Math.min(1, s.pos)), 'stop-color': `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`, 'stop-opacity': c.a }))
  }
}

/** 8×8 bitmaps for DrawingML preset patterns (1 = foreground). */
const PATTERNS: Record<string, string[]> = {
  horz: ['11111111', '00000000', '00000000', '00000000', '11111111', '00000000', '00000000', '00000000'],
  vert: ['10001000', '10001000', '10001000', '10001000', '10001000', '10001000', '10001000', '10001000'],
  ltHorz: ['11111111', '00000000', '00000000', '00000000', '11111111', '00000000', '00000000', '00000000'],
  ltVert: ['10001000', '10001000', '10001000', '10001000', '10001000', '10001000', '10001000', '10001000'],
  dkHorz: ['11111111', '11111111', '00000000', '00000000', '11111111', '11111111', '00000000', '00000000'],
  dkVert: ['11001100', '11001100', '11001100', '11001100', '11001100', '11001100', '11001100', '11001100'],
  narHorz: ['11111111', '00000000', '11111111', '00000000', '11111111', '00000000', '11111111', '00000000'],
  narVert: ['10101010', '10101010', '10101010', '10101010', '10101010', '10101010', '10101010', '10101010'],
  wdUpDiag: ['11000001', '10000011', '00000111', '00001110', '00011100', '00111000', '01110000', '11100000'],
  wdDnDiag: ['10000011', '11000001', '11100000', '01110000', '00111000', '00011100', '00001110', '00000111'],
  upDiag: ['00010001', '00100010', '01000100', '10001000', '00010001', '00100010', '01000100', '10001000'],
  dnDiag: ['10001000', '01000100', '00100010', '00010001', '10001000', '01000100', '00100010', '00010001'],
  ltUpDiag: ['00010001', '00100010', '01000100', '10001000', '00010001', '00100010', '01000100', '10001000'],
  ltDnDiag: ['10001000', '01000100', '00100010', '00010001', '10001000', '01000100', '00100010', '00010001'],
  dkUpDiag: ['00110011', '01100110', '11001100', '10011001', '00110011', '01100110', '11001100', '10011001'],
  dkDnDiag: ['11001100', '01100110', '00110011', '10011001', '11001100', '01100110', '00110011', '10011001'],
  cross: ['11111111', '10001000', '10001000', '10001000', '11111111', '10001000', '10001000', '10001000'],
  smGrid: ['11111111', '10001000', '10001000', '10001000', '11111111', '10001000', '10001000', '10001000'],
  lgGrid: ['11111111', '10000000', '10000000', '10000000', '10000000', '10000000', '10000000', '10000000'],
  diagCross: ['10000001', '01000010', '00100100', '00011000', '00011000', '00100100', '01000010', '10000001'],
  smCheck: ['11001100', '11001100', '00110011', '00110011', '11001100', '11001100', '00110011', '00110011'],
  lgCheck: ['11110000', '11110000', '11110000', '11110000', '00001111', '00001111', '00001111', '00001111'],
  dotGrid: ['10101010', '00000000', '10001000', '00000000', '10101010', '00000000', '10001000', '00000000'],
  dotDmnd: ['10000000', '00000000', '00100010', '00000000', '10001000', '00000000', '00100010', '00000000'],
  smConfetti: ['10000000', '00010000', '00000010', '01000000', '00001000', '00000001', '00100000', '00000100'],
  lgConfetti: ['11000000', '11011000', '00011011', '00000011', '01100000', '01101100', '00001100', '00000000'],
  horzBrick: ['11111111', '10000000', '10000000', '10000000', '11111111', '00001000', '00001000', '00001000'],
  diagBrick: ['10000000', '01000000', '00100000', '00010000', '00011000', '00100100', '01000010', '10000001'],
  solidDmnd: ['00010000', '00111000', '01111100', '11111110', '01111100', '00111000', '00010000', '00000000'],
  openDmnd: ['10000010', '01000100', '00101000', '00010000', '00101000', '01000100', '10000010', '00000001'],
  dashHorz: ['11110000', '00000000', '00000000', '00000000', '00001111', '00000000', '00000000', '00000000'],
  dashVert: ['10000000', '10000000', '10000000', '10000000', '00001000', '00001000', '00001000', '00001000'],
  dashUpDiag: ['00010000', '00100000', '01000000', '10000000', '00000001', '00000010', '00000100', '00001000'],
  dashDnDiag: ['10000000', '01000000', '00100000', '00010000', '00001000', '00000100', '00000010', '00000001'],
  zigZag: ['10000001', '01000010', '00100100', '00011000', '10000001', '01000010', '00100100', '00011000'],
  wave: ['00000000', '00011000', '10100101', '01000010', '00000000', '00011000', '10100101', '01000010'],
  weave: ['10001000', '01010100', '00100010', '01000101', '10001000', '00010100', '00100010', '01010001'],
  plaid: ['10101010', '01010101', '10101010', '01010101', '11110000', '11110000', '11110000', '11110000'],
  divot: ['00000000', '00010000', '00001000', '00010000', '00000000', '00000001', '10000000', '00000001'],
  shingle: ['00000011', '10000100', '01001000', '00110000', '00001100', '00000010', '00000001', '00000001'],
  trellis: ['11111111', '01100110', '11111111', '10011001', '11111111', '01100110', '11111111', '10011001'],
  sphere: ['01111110', '10001111', '10001111', '11111111', '11111111', '11111111', '01111110', '00000000'],
}

function pattern(preset: string, fg: string, bg: string, defs: SVGDefsElement): string {
  const id = nextId('p')
  const size = 6 // pt per 8×8 cell, close to PowerPoint's on-screen density
  const cell = size / 8
  const p = svgEl('pattern', { id, patternUnits: 'userSpaceOnUse', width: size, height: size })
  p.appendChild(svgEl('rect', { width: size, height: size, fill: bg }))
  const pct = /^pct(\d+)$/.exec(preset)
  if (pct) {
    // percentage patterns: an even dot spread with the given coverage
    const coverage = Number(pct[1]) / 100
    const n = Math.round(coverage * 64)
    for (let i = 0; i < n; i++) {
      const k = (i * 37) % 64
      p.appendChild(svgEl('rect', { x: (k % 8) * cell, y: Math.floor(k / 8) * cell, width: cell, height: cell, fill: fg }))
    }
  } else {
    const rows = PATTERNS[preset] ?? PATTERNS.smGrid
    rows.forEach((row, y) => {
      for (let x = 0; x < 8; x++) if (row[x] === '1') p.appendChild(svgEl('rect', { x: x * cell, y: y * cell, width: cell, height: cell, fill: fg }))
    })
  }
  defs.appendChild(p)
  return id
}

/** Draws an image fill clipped to `clipPathId` (or the full box). */
export function imageFill(fill: Extract<Fill, { type: 'image' }>, g: SVGGElement, defs: SVGDefsElement, w: number, h: number, media: MediaStore) {
  const href = media.url(fill.src)
  if (!href) return
  const fx = imageFilter(fill.effects, defs)
  if (fill.mode === 'tile' && fill.tile) {
    const nat = media.imageSize(fill.src)
    const tw = ((nat?.w ?? 96) * 0.75) * fill.tile.sx
    const th = ((nat?.h ?? 96) * 0.75) * fill.tile.sy
    const id = nextId('t')
    const p = svgEl('pattern', { id, patternUnits: 'userSpaceOnUse', width: tw, height: th, x: fill.tile.tx, y: fill.tile.ty })
    p.appendChild(svgEl('image', { href, width: tw, height: th, preserveAspectRatio: 'none' }))
    defs.appendChild(p)
    g.appendChild(svgEl('rect', { width: w, height: h, fill: `url(#${id})`, filter: fx, opacity: fill.effects.alpha }))
    return
  }
  const fr = fill.fillRect
  const bx = w * fr.l
  const by = h * fr.t
  const bw = w * (1 - fr.l - fr.r)
  const bh = h * (1 - fr.t - fr.b)
  const c = fill.crop
  const iw = bw / Math.max(0.001, 1 - c.l - c.r)
  const ih = bh / Math.max(0.001, 1 - c.t - c.b)
  const img = svgEl('image', {
    href,
    x: bx - c.l * iw,
    y: by - c.t * ih,
    width: iw,
    height: ih,
    preserveAspectRatio: 'none',
    filter: fx,
    opacity: fill.effects.alpha,
  })
  g.appendChild(img)
}

/** SVG filter for picture adjustments; returns `url(#id)` or undefined. */
export function imageFilter(fx: ImageEffects, defs: SVGDefsElement): string | undefined {
  const parts: SVGElement[] = []
  if (fx.grayscale) parts.push(svgEl('feColorMatrix', { type: 'saturate', values: 0 }))
  if (fx.bright || fx.contrast) {
    const c = 1 + (fx.contrast ?? 0)
    const b = (fx.bright ?? 0) + (1 - c) / 2
    const t = svgEl('feComponentTransfer')
    for (const ch of ['feFuncR', 'feFuncG', 'feFuncB'] as const) t.appendChild(svgEl(ch, { type: 'linear', slope: c, intercept: b }))
    parts.push(t)
  }
  if (fx.duotone) {
    const [a, b] = fx.duotone.map(parseCss)
    parts.push(svgEl('feColorMatrix', { type: 'saturate', values: 0 }))
    const t = svgEl('feComponentTransfer')
    t.appendChild(svgEl('feFuncR', { type: 'table', tableValues: `${a.r / 255} ${b.r / 255}` }))
    t.appendChild(svgEl('feFuncG', { type: 'table', tableValues: `${a.g / 255} ${b.g / 255}` }))
    t.appendChild(svgEl('feFuncB', { type: 'table', tableValues: `${a.b / 255} ${b.b / 255}` }))
    parts.push(t)
  }
  if (fx.biLevel !== undefined) {
    const t = svgEl('feComponentTransfer')
    for (const ch of ['feFuncR', 'feFuncG', 'feFuncB'] as const) t.appendChild(svgEl(ch, { type: 'discrete', tableValues: '0 1' }))
    parts.push(svgEl('feColorMatrix', { type: 'saturate', values: 0 }), t)
  }
  if (!parts.length) return undefined
  const id = nextId('f')
  const f = svgEl('filter', { id, 'color-interpolation-filters': 'sRGB' })
  parts.forEach((p) => f.appendChild(p))
  defs.appendChild(f)
  return `url(#${id})`
}

/** CSS filter string for an <img> (cheaper than SVG for plain pictures). */
export function cssImageFilter(fx: ImageEffects): string {
  const out: string[] = []
  if (fx.grayscale || fx.duotone) out.push('grayscale(1)')
  if (fx.bright) out.push(`brightness(${1 + fx.bright})`)
  if (fx.contrast) out.push(`contrast(${1 + fx.contrast})`)
  return out.join(' ')
}

const DASH: Record<string, number[]> = {
  solid: [],
  dot: [1, 1],
  dash: [4, 3],
  lgDash: [8, 3],
  dashDot: [4, 3, 1, 3],
  lgDashDot: [8, 3, 1, 3],
  lgDashDotDot: [8, 3, 1, 3, 1, 3],
  sysDash: [3, 1],
  sysDot: [1, 1],
  sysDashDot: [3, 1, 1, 1],
  sysDashDotDot: [3, 1, 1, 1, 1, 1],
}

export function strokeAttrs(line: Line, defs: SVGDefsElement, w: number, h: number): Record<string, string | number> {
  const width = Math.max(line.width, 0.25)
  const paint = svgPaint(line.fill, defs, w, h)
  const pattern = typeof line.dash === 'string' ? DASH[line.dash] ?? [] : line.dash
  const attrs: Record<string, string | number> = {
    stroke: paint.paint,
    'stroke-width': width,
    'stroke-linecap': line.cap === 'round' ? 'round' : line.cap === 'square' ? 'square' : 'butt',
    'stroke-linejoin': line.join,
    'stroke-miterlimit': 8,
  }
  if (pattern.length) attrs['stroke-dasharray'] = pattern.map((d) => (line.cap === 'round' && d === 1 ? 0.01 : d * width)).join(' ')
  return attrs
}

const END_SIZE = { sm: 2, med: 3, lg: 5 }

/** Arrowhead marker for line ends; returns `url(#id)`. */
export function lineEndMarker(end: LineEnd, color: string, defs: SVGDefsElement, start: boolean): string {
  const id = nextId('m')
  const L = END_SIZE[end.len]
  const W = END_SIZE[end.w]
  const m = svgEl('marker', {
    id,
    markerUnits: 'strokeWidth',
    markerWidth: L + 1,
    markerHeight: W + 1,
    viewBox: `0 0 ${L} ${W}`,
    refX: end.type === 'arrow' ? L - 0.5 : end.type === 'oval' || end.type === 'diamond' ? L / 2 : L * 0.85,
    refY: W / 2,
    orient: start ? 'auto-start-reverse' : 'auto',
    overflow: 'visible',
  })
  let shape: SVGElement
  switch (end.type) {
    case 'oval':
      shape = svgEl('ellipse', { cx: L / 2, cy: W / 2, rx: L / 2, ry: W / 2, fill: color })
      break
    case 'diamond':
      shape = svgEl('path', { d: `M0 ${W / 2}L${L / 2} 0L${L} ${W / 2}L${L / 2} ${W}Z`, fill: color })
      break
    case 'stealth':
      shape = svgEl('path', { d: `M0 0L${L} ${W / 2}L0 ${W}L${L * 0.3} ${W / 2}Z`, fill: color })
      break
    case 'arrow':
      shape = svgEl('path', { d: `M0 0L${L} ${W / 2}L0 ${W}`, fill: 'none', stroke: color, 'stroke-width': 0.8, 'stroke-linejoin': 'miter' })
      break
    default:
      shape = svgEl('path', { d: `M0 0L${L} ${W / 2}L0 ${W}Z`, fill: color })
  }
  m.appendChild(shape)
  defs.appendChild(m)
  return `url(#${id})`
}

/** CSS filter for shadow and glow effects. */
export function effectFilter(fx: Effects): string {
  const out: string[] = []
  if (fx.shadow) {
    const a = (fx.shadow.dir * Math.PI) / 180
    const dx = +(Math.cos(a) * fx.shadow.dist).toFixed(2)
    const dy = +(Math.sin(a) * fx.shadow.dist).toFixed(2)
    out.push(`drop-shadow(${dx}px ${dy}px ${+(fx.shadow.blur / 2).toFixed(2)}px ${fx.shadow.color})`)
  }
  if (fx.glow) {
    const r = +(fx.glow.radius / 2).toFixed(2)
    out.push(`drop-shadow(0 0 ${r}px ${fx.glow.color})`, `drop-shadow(0 0 ${r}px ${fx.glow.color})`)
  }
  return out.join(' ')
}

/** CSS reflection (supported in Chromium and Safari, ignored elsewhere). */
export function reflectionCss(fx: Effects): string | undefined {
  const r = fx.reflection
  if (!r) return undefined
  return `below ${r.dist}px linear-gradient(to bottom, transparent ${(1 - r.endPos) * 100}%, rgba(255,255,255,${r.startA * 0.9}))`
}

/** Lighten/darken path fills used by 3D-looking presets (e.g. can, cube). */
export function shadePaint(paint: string, mode: string): string {
  if (!paint.startsWith('rgb')) return paint
  const c = parseCss(paint)
  const k = { lighten: 0.4, lightenLess: 0.2, darken: -0.4, darkenLess: -0.2 }[mode] ?? 0
  const f = (v: number) => (k > 0 ? v + (255 - v) * k : v * (1 + k))
  return `rgba(${Math.round(f(c.r))}, ${Math.round(f(c.g))}, ${Math.round(f(c.b))}, ${c.a})`
}
