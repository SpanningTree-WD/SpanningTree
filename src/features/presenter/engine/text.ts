import { parseAction, type SlideIndex } from './actions'
import { colorChild, css, resolveCss } from './color'
import { emu, fillChild, mediaRef, parseEffects, parseFill, parseLine, type PartContext, type StyleRefs } from './fill'
import type { Bullet, Paragraph, RunProps, TextBody, TextRun } from './model'
import { themeTypeface } from './theme'
import { child, children, type XNode } from './xml'

/** A list-style source (a:lstStyle, p:titleStyle, p:bodyStyle, a:defaultTextStyle …) in its own part. */
export interface TextLayer {
  node: XNode | undefined
  ctx: PartContext
}

export interface TextOptions {
  /** list-style sources, lowest priority first */
  layers: TextLayer[]
  /** bodyPr elements, lowest priority first (the shape's own last) */
  bodyChain: XNode[]
  ctx: PartContext
  slides: SlideIndex
  style?: StyleRefs
  /** treat the text as a table cell (different default insets) */
  tableCell?: boolean
}

interface ParaDraft {
  align: Paragraph['align']
  marL: number
  indent: number
  lineSpacing: Paragraph['lineSpacing']
  spaceBefore: Paragraph['spaceBefore']
  spaceAfter: Paragraph['spaceAfter']
  rtl: boolean
  defTab: number
  tabs: Paragraph['tabs']
  fontAlign: string
  bu: {
    kind: 'inherit' | 'none' | 'char' | 'num' | 'image'
    char?: string
    scheme?: string
    startAt?: number
    font?: string // undefined = follow text
    color?: string // undefined = follow text
    size?: { pct?: number; pts?: number }
    image?: Bullet
  }
}

const DEFAULT_RUN = (): RunProps => ({
  size: 18,
  bold: false,
  italic: false,
  underline: 'none',
  strike: 'noStrike',
  baseline: 0,
  caps: 'none',
  spacing: 0,
  fill: { type: 'solid', color: 'rgb(0, 0, 0)' },
  font: {},
})

const DEFAULT_PARA = (): ParaDraft => ({
  align: 'l',
  marL: 0,
  indent: 0,
  lineSpacing: { pct: 1 },
  spaceBefore: { pts: 0 },
  spaceAfter: { pts: 0 },
  rtl: false,
  defTab: 72,
  tabs: [],
  fontAlign: 'auto',
  bu: { kind: 'inherit' },
})

function spacing(node: XNode | undefined) {
  const p = child(node, 'a:spcPct')
  if (p) return { pct: Number(p.a.val ?? 100000) / 100000 }
  const s = child(node, 'a:spcPts')
  if (s) return { pts: Number(s.a.val ?? 0) / 100 }
  return undefined
}

function applyPPr(d: ParaDraft, pPr: XNode | undefined, ctx: PartContext) {
  if (!pPr) return
  const a = pPr.a
  if (a.algn) d.align = a.algn as ParaDraft['align']
  if (a.marL !== undefined) d.marL = emu(a.marL)
  if (a.indent !== undefined) d.indent = emu(a.indent)
  if (a.rtl !== undefined) d.rtl = a.rtl === '1'
  if (a.defTabSz !== undefined) d.defTab = emu(a.defTabSz) || 72
  if (a.fontAlgn) d.fontAlign = a.fontAlgn
  for (const c of pPr.c) {
    switch (c.n) {
      case 'a:lnSpc':
        d.lineSpacing = spacing(c) ?? d.lineSpacing
        break
      case 'a:spcBef':
        d.spaceBefore = spacing(c) ?? d.spaceBefore
        break
      case 'a:spcAft':
        d.spaceAfter = spacing(c) ?? d.spaceAfter
        break
      case 'a:tabLst':
        d.tabs = children(c, 'a:tab').map((t) => ({ pos: emu(t.a.pos), align: t.a.algn ?? 'l' }))
        break
      case 'a:buNone':
        d.bu = { ...d.bu, kind: 'none' }
        break
      case 'a:buChar':
        d.bu = { ...d.bu, kind: 'char', char: c.a.char ?? '•' }
        break
      case 'a:buAutoNum':
        d.bu = { ...d.bu, kind: 'num', scheme: c.a.type ?? 'arabicPeriod', startAt: Number(c.a.startAt ?? 1) }
        break
      case 'a:buBlip': {
        const src = mediaRef(ctx, child(c, 'a:blip')?.a['r:embed'])
        d.bu = { ...d.bu, kind: src ? 'image' : 'char', char: '•', image: src ? { type: 'image', src } : undefined }
        break
      }
      case 'a:buFontTx':
        d.bu = { ...d.bu, font: undefined }
        break
      case 'a:buFont':
        d.bu = { ...d.bu, font: c.a.typeface }
        break
      case 'a:buClrTx':
        d.bu = { ...d.bu, color: undefined }
        break
      case 'a:buClr':
        d.bu = { ...d.bu, color: resolveCss(colorChild(c), ctx.colors) }
        break
      case 'a:buSzTx':
        d.bu = { ...d.bu, size: undefined }
        break
      case 'a:buSzPct':
        d.bu = { ...d.bu, size: { pct: Number(c.a.val ?? 100000) / 100000 } }
        break
      case 'a:buSzPts':
        d.bu = { ...d.bu, size: { pts: Number(c.a.val ?? 1200) / 100 } }
        break
      default:
        break
    }
  }
}

interface RunExtras {
  hlinkTextColor?: boolean
}

function applyRPr(p: RunProps, rPr: XNode | undefined, ctx: PartContext, extras?: RunExtras) {
  if (!rPr) return
  const a = rPr.a
  if (a.sz !== undefined) p.size = Number(a.sz) / 100
  if (a.b !== undefined) p.bold = a.b === '1' || a.b === 'true'
  if (a.i !== undefined) p.italic = a.i === '1' || a.i === 'true'
  if (a.u !== undefined) p.underline = a.u
  if (a.strike !== undefined) p.strike = a.strike as RunProps['strike']
  if (a.baseline !== undefined) p.baseline = Number(a.baseline) / 1000
  if (a.cap !== undefined) p.caps = a.cap as RunProps['caps']
  if (a.spc !== undefined) p.spacing = Number(a.spc) / 100
  if (a.lang) p.lang = a.lang
  for (const c of rPr.c) {
    switch (c.n) {
      case 'a:noFill':
      case 'a:solidFill':
      case 'a:gradFill':
      case 'a:blipFill':
      case 'a:pattFill':
        p.fill = parseFill(c, ctx) ?? p.fill
        break
      case 'a:ln':
        p.outline = parseLine(c, ctx, p.outline)
        if (p.outline && p.outline.fill.type === 'none') p.outline = undefined
        break
      case 'a:effectLst': {
        const fx = parseEffects(c, ctx.colors)
        p.shadow = fx.shadow
        p.glow = fx.glow
        break
      }
      case 'a:highlight':
        p.highlight = resolveCss(colorChild(c), ctx.colors)
        break
      case 'a:uFill':
        p.underlineColor = resolveCss(colorChild(fillChild(c)), ctx.colors)
        break
      case 'a:uFillTx':
        p.underlineColor = undefined
        break
      case 'a:latin':
        p.font = { ...p.font, latin: c.a.typeface }
        break
      case 'a:ea':
        p.font = { ...p.font, ea: c.a.typeface }
        break
      case 'a:cs':
        p.font = { ...p.font, cs: c.a.typeface }
        break
      case 'a:sym':
        p.font = { ...p.font, sym: c.a.typeface }
        break
      case 'a:rtl':
        p.rtl = c.a.val !== '0'
        break
      case 'a:hlinkClick':
        if (extras) extras.hlinkTextColor = !!findHlinkTextColor(c)
        break
      default:
        break
    }
  }
}

function findHlinkTextColor(h: XNode): boolean {
  // <a:extLst><a:ext uri="{A12FA001-…}"><ahyp:hlinkClr val="tx"/></a:ext></a:extLst>
  const ext = child(h, 'a:extLst')
  return !!ext && JSON.stringify(ext).includes('"val":"tx"')
}

function levelNode(layer: XNode | undefined, level: number) {
  return child(layer, `a:lvl${level + 1}pPr`)
}

function resolvedFonts(p: RunProps, ctx: PartContext) {
  const lang = p.lang
  p.font = {
    latin: themeTypeface(p.font.latin, ctx.theme, lang),
    ea: themeTypeface(p.font.ea, ctx.theme, lang),
    cs: themeTypeface(p.font.cs, ctx.theme, lang),
    sym: themeTypeface(p.font.sym, ctx.theme, lang),
  }
}

/** Body properties merged over the chain, with DrawingML defaults. */
export function resolveBody(chain: XNode[], tableCell = false): Omit<TextBody, 'paragraphs'> {
  const body: Omit<TextBody, 'paragraphs'> = {
    insets: tableCell ? { l: 7.2, t: 3.6, r: 7.2, b: 3.6 } : { l: 7.2, t: 3.6, r: 7.2, b: 3.6 },
    anchor: 't',
    anchorCtr: false,
    wrap: true,
    vert: 'horz',
    rot: 0,
    upright: false,
    autofit: { type: 'none', fontScale: 1, lnSpcReduction: 0 },
    columns: { count: 1, spacing: 0 },
  }
  for (const b of chain) {
    if (!b) continue
    const a = b.a
    if (a.lIns !== undefined) body.insets.l = emu(a.lIns)
    if (a.tIns !== undefined) body.insets.t = emu(a.tIns)
    if (a.rIns !== undefined) body.insets.r = emu(a.rIns)
    if (a.bIns !== undefined) body.insets.b = emu(a.bIns)
    if (a.anchor) body.anchor = a.anchor as TextBody['anchor']
    if (a.anchorCtr !== undefined) body.anchorCtr = a.anchorCtr === '1'
    if (a.wrap) body.wrap = a.wrap !== 'none'
    if (a.vert) body.vert = a.vert as TextBody['vert']
    if (a.rot !== undefined) body.rot = Number(a.rot) / 60000
    if (a.upright !== undefined) body.upright = a.upright === '1'
    if (a.numCol !== undefined) body.columns.count = Math.max(1, Number(a.numCol))
    if (a.spcCol !== undefined) body.columns.spacing = emu(a.spcCol)
    const norm = child(b, 'a:normAutofit')
    if (norm)
      body.autofit = {
        type: 'norm',
        fontScale: Number(norm.a.fontScale ?? 100000) / 100000,
        lnSpcReduction: Number(norm.a.lnSpcReduction ?? 0) / 100000,
      }
    if (child(b, 'a:spAutoFit')) body.autofit = { type: 'shape', fontScale: 1, lnSpcReduction: 0 }
    if (child(b, 'a:noAutofit')) body.autofit = { type: 'none', fontScale: 1, lnSpcReduction: 0 }
    const warp = child(b, 'a:prstTxWarp')
    if (warp && warp.a.prst && warp.a.prst !== 'textNoShape') body.warp = warp.a.prst
  }
  return body
}

export function parseTextBody(txBody: XNode | undefined, opts: TextOptions): TextBody | undefined {
  if (!txBody) return undefined
  const { ctx } = opts
  const ownLst = child(txBody, 'a:lstStyle')
  const layers: TextLayer[] = [...opts.layers]
  if (ownLst) layers.push({ node: ownLst, ctx })
  const bodyPr = child(txBody, 'a:bodyPr')
  const body = resolveBody(bodyPr ? [...opts.bodyChain, bodyPr] : opts.bodyChain, opts.tableCell)

  const paragraphs: Paragraph[] = []
  const counters: { scheme: string; n: number }[] = []
  let index = 0
  for (const p of children(txBody, 'a:p')) {
    const pPr = child(p, 'a:pPr')
    const level = Math.min(8, Math.max(0, Number(pPr?.a.lvl ?? 0)))
    const draft = DEFAULT_PARA()
    const base = DEFAULT_RUN()
    let first = true
    for (const layer of layers) {
      const def = child(layer.node, 'a:defPPr')
      const lvl = levelNode(layer.node, level)
      applyPPr(draft, def, layer.ctx)
      applyPPr(draft, lvl, layer.ctx)
      applyRPr(base, child(def, 'a:defRPr'), layer.ctx)
      applyRPr(base, child(lvl, 'a:defRPr'), layer.ctx)
      if (first) {
        first = false
        // shape style font reference sits above the deck-wide defaults
        if (opts.style?.fontColor) base.fill = { type: 'solid', color: opts.style.fontColor }
        if (opts.style?.fontFace) {
          const f = opts.style.fontFace === 'major' ? '+mj' : '+mn'
          base.font = { latin: `${f}-lt`, ea: `${f}-ea`, cs: `${f}-cs` }
        }
      }
    }
    if (layers.length === 0 && opts.style) {
      if (opts.style.fontColor) base.fill = { type: 'solid', color: opts.style.fontColor }
    }
    applyPPr(draft, pPr, ctx)
    if (!base.font.latin) base.font = { ...base.font, latin: '+mn-lt' }
    if (!base.font.ea) base.font = { ...base.font, ea: '+mn-ea' }

    const runs: TextRun[] = []
    for (const r of p.c) {
      if (r.n === 'a:r' || r.n === 'a:fld') {
        const props = cloneRun(base)
        const extras: RunExtras = {}
        const rPr = child(r, 'a:rPr')
        applyRPr(props, rPr, ctx, extras)
        const link = child(rPr, 'a:hlinkClick')
        const action = parseAction(link, ctx, opts.slides)
        if (link && action && action.kind !== 'none' && !extras.hlinkTextColor && !hasExplicitFill(rPr)) {
          props.fill = { type: 'solid', color: css(ctx.colors.scheme[ctx.colors.map.hlink ?? 'hlink'] ?? ctx.theme.colors.hlink) }
          if (props.underline === 'none') props.underline = 'sng'
        }
        resolvedFonts(props, ctx)
        const text = child(r, 'a:t')?.t ?? ''
        if (r.n === 'a:fld') runs.push({ kind: 'field', field: r.a.type ?? '', text, props, action })
        else runs.push({ kind: 'text', text, props, action })
      } else if (r.n === 'a:br') {
        const props = cloneRun(base)
        applyRPr(props, child(r, 'a:rPr'), ctx)
        resolvedFonts(props, ctx)
        runs.push({ kind: 'break', props })
      } else if (r.n === 'a14:m' || r.n === 'm:oMathPara' || r.n === 'm:oMath') {
        // equations without a fallback picture: show their plain text
        const text = mathText(r)
        if (text) {
          const props = cloneRun(base)
          resolvedFonts(props, ctx)
          props.font = { ...props.font, latin: 'Cambria Math' }
          runs.push({ kind: 'text', text, props })
        }
      }
    }
    const endProps = cloneRun(base)
    applyRPr(endProps, child(p, 'a:endParaRPr'), ctx)
    resolvedFonts(endProps, ctx)

    // ----- bullets & numbering -----
    for (let l = level + 1; l < counters.length; l++) delete counters[l]
    let bullet: Bullet = { type: 'none' }
    const hasText = runs.some((r) => r.kind !== 'break' && (r.kind === 'field' || r.text.length > 0))
    const firstRun = runs.find((r) => r.kind !== 'break')?.props ?? endProps
    const bu = draft.bu
    if (hasText && bu.kind === 'char') {
      const font = bu.font
      bullet = {
        type: 'char',
        char: symbolChar(bu.char ?? '•', font),
        font: font && !SYMBOL_FONTS.has(font.toLowerCase()) ? font : undefined,
        color: bu.color,
        size: bu.size,
      }
    } else if (hasText && bu.kind === 'num') {
      const scheme = bu.scheme ?? 'arabicPeriod'
      const prev = counters[level]
      const n = prev && prev.scheme === scheme ? prev.n + 1 : bu.startAt ?? 1
      counters[level] = { scheme, n }
      bullet = { type: 'num', text: autoNumber(scheme, n), font: bu.font, color: bu.color, size: bu.size }
    } else if (hasText && bu.kind === 'image' && bu.image) {
      bullet = { ...(bu.image as Extract<Bullet, { type: 'image' }>), size: bu.size }
    }
    if (bu.kind !== 'num' && hasText) delete counters[level]
    void firstRun

    paragraphs.push({
      align: draft.align,
      level,
      marL: draft.marL,
      indent: draft.indent,
      lineSpacing: draft.lineSpacing,
      spaceBefore: draft.spaceBefore,
      spaceAfter: draft.spaceAfter,
      bullet,
      rtl: draft.rtl,
      defTab: draft.defTab,
      tabs: draft.tabs,
      runs,
      endProps,
      fontAlign: draft.fontAlign,
      index: index++,
    })
  }
  return { ...body, paragraphs }
}

function hasExplicitFill(rPr: XNode | undefined) {
  return !!rPr && rPr.c.some((c) => c.n === 'a:solidFill' || c.n === 'a:gradFill')
}

function cloneRun(p: RunProps): RunProps {
  return { ...p, font: { ...p.font } }
}

function mathText(node: XNode): string {
  let s = ''
  const walk = (n: XNode) => {
    if (n.n === 'm:t' || n.n === 'a:t') s += n.t
    n.c.forEach(walk)
  }
  walk(node)
  return s
}

// ---------- bullets ----------

const SYMBOL_FONTS = new Set(['wingdings', 'wingdings 2', 'wingdings 3', 'symbol', 'webdings', 'monotype sorts', 'zapfdingbats'])

/** Common Wingdings/Symbol bullet glyphs mapped to Unicode, so no symbol font is needed. */
const WINGDINGS: Record<string, string> = {
  l: '●', n: '■', u: '◆', v: '❖', q: '❑', Ø: '➢', '§': '■', ü: '✔', û: '✘', Ÿ: '•', o: '□', p: '◻', w: '⬥',
  è: '➔', à: '➢', ð: '⇨', J: '☺', '«': '★', ª: '✦',
  // characters in the private use area (PowerPoint maps symbol fonts to U+F0xx)
  '': '●', '': '■', '': '◆', '': '❖', '': '❑', '': '➢', '': '■',
  '': '✔', '': '•', '': '•', '': '◻', '': '➔', '': '➢',
}
const SYMBOL: Record<string, string> = { '·': '•', '': '•', '': '▪', o: 'o', '-': '–', '§': '▪' }

function symbolChar(ch: string, font?: string): string {
  const f = (font ?? '').toLowerCase()
  if (f.startsWith('wingdings')) return WINGDINGS[ch] ?? (ch.charCodeAt(0) >= 0xf000 ? '•' : ch)
  if (f === 'symbol') return SYMBOL[ch] ?? (ch.charCodeAt(0) >= 0xf000 ? '•' : ch)
  if (ch.charCodeAt(0) >= 0xf000 && ch.charCodeAt(0) <= 0xf0ff) return WINGDINGS[ch] ?? '•'
  return ch
}

function roman(n: number): string {
  const map: [number, string][] = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ]
  let s = ''
  for (const [v, r] of map) while (n >= v) { s += r; n -= v }
  return s
}

function alpha(n: number): string {
  let s = ''
  while (n > 0) {
    n--
    s = String.fromCharCode(97 + (n % 26)) + s
    n = Math.floor(n / 26)
  }
  return s
}

const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'
const BLACK_CIRCLED = '❶❷❸❹❺❻❼❽❾❿⓫⓬⓭⓮⓯⓰⓱⓲⓳⓴'
const HANGUL = '가나다라마바사아자차카타파하'
const GANADA = '가나다라마바사아자차카타파하'
const CHINESE = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']

export function autoNumber(scheme: string, n: number): string {
  const s = scheme
  let core: string
  if (s.startsWith('arabic')) core = String(n)
  else if (s.startsWith('romanUc')) core = roman(n).toUpperCase()
  else if (s.startsWith('romanLc')) core = roman(n)
  else if (s.startsWith('alphaUc')) core = alpha(n).toUpperCase()
  else if (s.startsWith('alphaLc')) core = alpha(n)
  else if (s.startsWith('circleNumDb') || s.startsWith('circleNumWdWhite')) return CIRCLED[n - 1] ?? String(n)
  else if (s.startsWith('circleNumWdBlack')) return BLACK_CIRCLED[n - 1] ?? String(n)
  else if (s.startsWith('ea1Chs') || s.startsWith('ea1Cht') || s.startsWith('ea1Jpn')) core = CHINESE[n] ?? String(n)
  else if (s.includes('Hangul') || s.includes('hangul')) core = HANGUL[n - 1] ?? GANADA[(n - 1) % 14]
  else core = String(n)
  if (s.endsWith('ParenBoth')) return `(${core})`
  if (s.endsWith('ParenR')) return `${core})`
  if (s.endsWith('Period') || s.endsWith('DbPeriod')) return `${core}.`
  if (s.endsWith('Minus')) return `- ${core} -`
  if (s.endsWith('Comma')) return `${core},`
  if (s.endsWith('Plain') || s.endsWith('Db')) return core
  return `${core}.`
}
