import { colorChild, css, resolveColor, resolveCss, type ColorContext, type RGBA } from './color'
import type { Effects, Fill, GradientStop, ImageEffects, Line, LineEnd, MediaRef, Rect, Shadow } from './model'
import type { OpcPackage } from './package'
import type { Theme } from './theme'
import { child, children, type XNode } from './xml'

/** Everything needed to resolve fills inside one part (slide, layout, master). */
export interface PartContext {
  pkg: OpcPackage
  part: string
  colors: ColorContext
  theme: Theme
}

const EMU_PER_PT = 12700
export const emu = (v: string | undefined, fallback = 0) => {
  if (v === undefined) return fallback
  const n = Number(v)
  return Number.isFinite(n) ? n / EMU_PER_PT : fallback
}
const pct = (v: string | undefined, fallback = 0) => (v === undefined ? fallback : Number(v) / 100000)
const ang = (v: string | undefined, fallback = 0) => (v === undefined ? fallback : Number(v) / 60000)

const FILL_NAMES = new Set(['a:noFill', 'a:solidFill', 'a:gradFill', 'a:blipFill', 'a:pattFill', 'a:grpFill'])

/** First fill element among the children of `node`. */
export function fillChild(node: XNode | undefined): XNode | undefined {
  return node?.c.find((c) => FILL_NAMES.has(c.n))
}

export function mediaRef(ctx: PartContext, relId: string | undefined): MediaRef | undefined {
  const rel = ctx.pkg.rel(ctx.part, relId)
  if (!rel || rel.external || !ctx.pkg.has(rel.target)) return undefined
  return { part: rel.target, contentType: ctx.pkg.contentType(rel.target) }
}

function rect(node: XNode | undefined): Rect {
  return { l: pct(node?.a.l), t: pct(node?.a.t), r: pct(node?.a.r), b: pct(node?.a.b) }
}

export function parseFill(node: XNode | undefined, ctx: PartContext, colors: ColorContext = ctx.colors): Fill | undefined {
  if (!node) return undefined
  switch (node.n) {
    case 'a:noFill':
      return { type: 'none' }
    case 'a:solidFill': {
      const c = resolveCss(colorChild(node), colors)
      return c ? { type: 'solid', color: c } : { type: 'none' }
    }
    case 'a:gradFill': {
      const stops: GradientStop[] = children(child(node, 'a:gsLst'), 'a:gs')
        .map((gs) => ({ pos: pct(gs.a.pos), color: resolveCss(colorChild(gs), colors) ?? 'rgb(0, 0, 0)' }))
        .sort((a, b) => a.pos - b.pos)
      const rotWithShape = node.a.rotWithShape !== '0'
      const lin = child(node, 'a:lin')
      const p = child(node, 'a:path')
      if (p) {
        return {
          type: 'gradient',
          kind: (p.a.path as 'circle' | 'rect' | 'shape') ?? 'circle',
          stops,
          focus: rect(child(p, 'a:fillToRect')),
          rotWithShape,
        }
      }
      return { type: 'gradient', kind: 'linear', stops, angle: ang(lin?.a.ang), scaled: lin?.a.scaled === '1', rotWithShape }
    }
    case 'a:blipFill': {
      const blip = child(node, 'a:blip')
      const src = mediaRef(ctx, blip?.a['r:embed'])
      if (!src) return { type: 'none' }
      const tile = child(node, 'a:tile')
      const stretch = child(node, 'a:stretch')
      return {
        type: 'image',
        src,
        crop: rect(child(node, 'a:srcRect')),
        mode: tile ? 'tile' : 'stretch',
        fillRect: rect(child(stretch, 'a:fillRect')),
        tile: tile
          ? {
              tx: emu(tile.a.tx),
              ty: emu(tile.a.ty),
              sx: pct(tile.a.sx, 1),
              sy: pct(tile.a.sy, 1),
              flip: tile.a.flip ?? 'none',
              align: tile.a.algn ?? 'tl',
            }
          : undefined,
        effects: imageEffects(blip, colors),
        rotWithShape: node.a.rotWithShape !== '0',
      }
    }
    case 'a:pattFill':
      return {
        type: 'pattern',
        preset: node.a.prst ?? 'pct5',
        fg: resolveCss(colorChild(child(node, 'a:fgClr')), colors) ?? 'rgb(0, 0, 0)',
        bg: resolveCss(colorChild(child(node, 'a:bgClr')), colors) ?? 'rgb(255, 255, 255)',
      }
    case 'a:grpFill':
      return { type: 'group' }
    default:
      return undefined
  }
}

export function imageEffects(blip: XNode | undefined, colors: ColorContext): ImageEffects {
  const fx: ImageEffects = {}
  for (const e of blip?.c ?? []) {
    switch (e.n) {
      case 'a:alphaModFix':
        fx.alpha = pct(e.a.amt, 1)
        break
      case 'a:grayscl':
        fx.grayscale = true
        break
      case 'a:lum':
        fx.bright = pct(e.a.bright)
        fx.contrast = pct(e.a.contrast)
        break
      case 'a:duotone': {
        const cs = e.c.map((c) => resolveCss(c, colors)).filter(Boolean) as string[]
        if (cs.length >= 2) fx.duotone = [cs[0], cs[1]]
        break
      }
      case 'a:clrChange': {
        const from = resolveCss(colorChild(child(e, 'a:clrFrom')), colors)
        const to = resolveColor(colorChild(child(e, 'a:clrTo')), colors)
        if (from && to && to.a === 0) fx.colorKey = from
        break
      }
      case 'a:biLevel':
        fx.biLevel = pct(e.a.thresh, 0.5)
        break
      case 'a:extLst': {
        // a14:imgProps brightness/contrast from newer PowerPoint versions
        for (const ext of e.c) {
          const layer = findDeep(ext, 'a14:imgEffect')
          for (const eff of layer ? layer.c : []) {
            if (eff.n === 'a14:brightnessContrast') {
              fx.bright = pct(eff.a.bright)
              fx.contrast = pct(eff.a.contrast)
            } else if (eff.n === 'a14:saturation' && eff.a.sat === '0') fx.grayscale = true
          }
        }
        break
      }
      default:
        break
    }
  }
  return fx
}

function findDeep(node: XNode, name: string): XNode | undefined {
  for (const c of node.c) {
    if (c.n === name) return c
    const f = findDeep(c, name)
    if (f) return f
  }
  return undefined
}

// ---------- lines ----------

const DEFAULT_LINE: Line = {
  fill: { type: 'none' },
  width: 0.75,
  dash: 'solid',
  cap: 'flat',
  join: 'round',
  compound: 'sng',
}

/** Applies an `a:ln` element on top of a base line (style reference or inherited). */
export function parseLine(node: XNode | undefined, ctx: PartContext, base?: Line, colors: ColorContext = ctx.colors): Line | undefined {
  if (!node) return base
  const line: Line = { ...(base ?? DEFAULT_LINE) }
  if (node.a.w !== undefined) line.width = emu(node.a.w)
  if (node.a.cap) line.cap = node.a.cap === 'rnd' ? 'round' : node.a.cap === 'sq' ? 'square' : 'flat'
  if (node.a.cmpd) line.compound = node.a.cmpd as Line['compound']
  const f = fillChild(node)
  if (f) line.fill = parseFill(f, ctx, colors) ?? line.fill
  const dash = child(node, 'a:prstDash')
  if (dash) line.dash = dash.a.val ?? 'solid'
  const cust = child(node, 'a:custDash')
  if (cust) line.dash = children(cust, 'a:ds').flatMap((ds) => [pct(ds.a.d, 1), pct(ds.a.sp, 1)])
  if (child(node, 'a:round')) line.join = 'round'
  else if (child(node, 'a:bevel')) line.join = 'bevel'
  else if (child(node, 'a:miter')) line.join = 'miter'
  const head = lineEnd(child(node, 'a:headEnd'))
  const tail = lineEnd(child(node, 'a:tailEnd'))
  if (head !== undefined) line.head = head ?? undefined
  if (tail !== undefined) line.tail = tail ?? undefined
  return line
}

function lineEnd(node: XNode | undefined): LineEnd | null | undefined {
  if (!node) return undefined
  const type = node.a.type
  if (!type || type === 'none') return null
  return {
    type: (['triangle', 'stealth', 'diamond', 'oval', 'arrow'].includes(type) ? type : 'triangle') as LineEnd['type'],
    w: (node.a.w as LineEnd['w']) ?? 'med',
    len: (node.a.len as LineEnd['len']) ?? 'med',
  }
}

// ---------- effects ----------

export function parseEffects(node: XNode | undefined, colors: ColorContext): Effects {
  const fx: Effects = {}
  const list = node?.n === 'a:effectLst' ? node : child(node, 'a:effectLst')
  if (!list) return fx
  for (const e of list.c) {
    switch (e.n) {
      case 'a:outerShdw':
      case 'a:prstShdw':
        fx.shadow = shadow(e, colors)
        break
      case 'a:innerShdw':
        fx.innerShadow = { ...shadow(e, colors), inner: true }
        break
      case 'a:glow':
        fx.glow = { radius: emu(e.a.rad), color: resolveCss(colorChild(e), colors) ?? 'rgba(0,0,0,0)' }
        break
      case 'a:softEdge':
        fx.softEdge = emu(e.a.rad)
        break
      case 'a:reflection':
        fx.reflection = {
          blur: emu(e.a.blurRad),
          startA: pct(e.a.stA, 1),
          endA: pct(e.a.endA, 0),
          endPos: pct(e.a.endPos, 1),
          dist: emu(e.a.dist),
        }
        break
      default:
        break
    }
  }
  return fx
}

function shadow(e: XNode, colors: ColorContext): Shadow {
  return {
    color: resolveCss(colorChild(e), colors) ?? 'rgba(0, 0, 0, 0.35)',
    blur: emu(e.a.blurRad),
    dist: emu(e.a.dist),
    dir: ang(e.a.dir),
    sx: pct(e.a.sx, 1),
    sy: pct(e.a.sy, 1),
  }
}

// ---------- shape style references (p:style) ----------

export interface StyleRefs {
  fill?: Fill
  line?: Line
  effects?: Effects
  fontColor?: string
  fontFace?: 'major' | 'minor'
}

/** Resolves `p:style` (lnRef/fillRef/effectRef/fontRef) against the theme. */
export function parseStyleRefs(style: XNode | undefined, ctx: PartContext): StyleRefs {
  if (!style) return {}
  const out: StyleRefs = {}
  const withPh = (ref: XNode | undefined): ColorContext => {
    const c = resolveColor(colorChild(ref), ctx.colors)
    return { ...ctx.colors, phClr: c ?? ctx.colors.phClr }
  }
  const fillRef = child(style, 'a:fillRef')
  if (fillRef) {
    const idx = Number(fillRef.a.idx ?? 0)
    const colors = withPh(fillRef)
    if (idx === 0) out.fill = { type: 'none' }
    else {
      const list = idx >= 1000 ? ctx.theme.bgFillStyles : ctx.theme.fillStyles
      const def = list[(idx >= 1000 ? idx - 1001 : idx - 1)]
      out.fill = parseFill(def, ctx, colors)
      // a bare color reference without theme entry still gives the shape its color
      if (!out.fill && colors.phClr) out.fill = { type: 'solid', color: css(colors.phClr) }
    }
  }
  const lnRef = child(style, 'a:lnRef')
  if (lnRef) {
    const idx = Number(lnRef.a.idx ?? 0)
    if (idx > 0) out.line = parseLine(ctx.theme.lineStyles[idx - 1], ctx, undefined, withPh(lnRef))
    else out.line = { ...DEFAULT_LINE, fill: { type: 'none' } }
  }
  const effectRef = child(style, 'a:effectRef')
  if (effectRef) {
    const idx = Number(effectRef.a.idx ?? 0)
    if (idx > 0) out.effects = parseEffects(ctx.theme.effectStyles[idx - 1], withPh(effectRef))
  }
  const fontRef = child(style, 'a:fontRef')
  if (fontRef) {
    out.fontFace = fontRef.a.idx === 'major' ? 'major' : 'minor'
    const c = resolveColor(colorChild(fontRef), ctx.colors)
    if (c) out.fontColor = css(c)
  }
  return out
}

export const toCss = (c: RGBA) => css(c)
