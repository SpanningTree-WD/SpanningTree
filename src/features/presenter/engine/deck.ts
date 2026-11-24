import { parseAction, type SlideIndex } from './actions'
import { parseChart } from './chart'
import type { ColorContext } from './color'
import {
  emu,
  fillChild,
  imageEffects,
  mediaRef,
  parseEffects,
  parseFill,
  parseLine,
  parseStyleRefs,
  type PartContext,
} from './fill'
import { buildGeometry } from './geometry'
import type {
  DeckModel,
  EmbeddedFont,
  Fill,
  GroupElement,
  MediaInfo,
  PictureElement,
  Rect,
  ShapeElement,
  SlideElement,
  SlideModel,
  TextBody,
} from './model'
import { OpcPackage, PackageError, REL } from './package'
import { parseTable } from './table'
import { parseTextBody, type TextLayer } from './text'
import { parseTheme, type Theme } from './theme'
import { parseTiming, parseTransition } from './timing'
import { child, children, find, path, type XNode } from './xml'

export { PackageError }

interface Placeholder {
  type: string
  idx?: string
  node: XNode
}

interface MasterInfo {
  part: string
  root: XNode
  theme: Theme
  clrMap: Record<string, string>
  placeholders: Placeholder[]
  txStyles: { title?: XNode; body?: XNode; other?: XNode }
}

interface LayoutInfo {
  part: string
  root: XNode
  master: MasterInfo
  clrMap: Record<string, string>
  placeholders: Placeholder[]
}

interface Scope {
  ctx: PartContext
  idPrefix: string
  layout?: LayoutInfo
  master: MasterInfo
  kind: 'slide' | 'layout' | 'master'
  slides: SlideIndex
  defaultTextStyle?: XNode
  presCtx: PartContext
  warnings: Set<string>
}

/** Maps a group's child coordinate space into the group's own box. */
interface Transform {
  ox: number
  oy: number
  sx: number
  sy: number
}

const IDENTITY: Transform = { ox: 0, oy: 0, sx: 1, sy: 1 }

export interface ParseOptions {
  /** called with progress 0..1 while slides are parsed */
  onProgress?: (fraction: number) => void
}

export function parseDeck(bytes: Uint8Array, options: ParseOptions = {}): ParsedDeck {
  const pkg = new OpcPackage(bytes)
  const presRel = pkg.relsOfType('', REL.officeDocument)[0]
  const presPart = presRel?.target ?? 'ppt/presentation.xml'
  const pres = pkg.xml(presPart)
  if (!pres || pres.n !== 'p:presentation') throw new PackageError('This file is not a PowerPoint presentation.')

  const sldSz = child(pres, 'p:sldSz')
  const width = emu(sldSz?.a.cx, 720)
  const height = emu(sldSz?.a.cy, 540)
  const firstNum = Number(pres.a.firstSlideNum ?? 1)

  const slideParts: string[] = []
  for (const s of children(child(pres, 'p:sldIdLst'), 'p:sldId')) {
    const rel = pkg.rel(presPart, s.a['r:id'])
    if (rel && pkg.has(rel.target)) slideParts.push(rel.target)
  }
  const slides: SlideIndex = new Map(slideParts.map((p, i) => [p, i]))

  // presentation-level properties
  const presProps = pkg.relsOfType(presPart, REL.presProps)[0]
  const propsRoot = presProps ? pkg.xml(presProps.target) : undefined
  const showPr = child(propsRoot, 'p:showPr')
  const show = {
    loop: showPr?.a.loop === '1',
    kiosk: !!child(showPr, 'p:kiosk'),
    useTimings: showPr?.a.useTimings !== '0',
    showAnimation: showPr?.a.showAnimation !== '0',
  }

  const warnings = new Set<string>()
  const masters = new Map<string, MasterInfo>()
  const layouts = new Map<string, LayoutInfo>()
  const fonts = new Set<string>()

  const loadMaster = (part: string): MasterInfo => {
    const hit = masters.get(part)
    if (hit) return hit
    const root = pkg.xml(part)!
    const themeRel = pkg.relsOfType(part, REL.theme)[0]
    const theme = parseTheme(themeRel ? pkg.xml(themeRel.target) : undefined)
    const info: MasterInfo = {
      part,
      root,
      theme,
      clrMap: { ...child(root, 'p:clrMap')?.a },
      placeholders: collectPlaceholders(root),
      txStyles: {
        title: path(root, 'p:txStyles', 'p:titleStyle'),
        body: path(root, 'p:txStyles', 'p:bodyStyle'),
        other: path(root, 'p:txStyles', 'p:otherStyle'),
      },
    }
    masters.set(part, info)
    return info
  }

  const loadLayout = (part: string): LayoutInfo => {
    const hit = layouts.get(part)
    if (hit) return hit
    const root = pkg.xml(part)!
    const masterRel = pkg.relsOfType(part, REL.slideMaster)[0]
    const master = loadMaster(masterRel?.target ?? firstMaster(pkg, presPart))
    const info: LayoutInfo = {
      part,
      root,
      master,
      clrMap: overrideMap(root, master.clrMap),
      placeholders: collectPlaceholders(root),
    }
    layouts.set(part, info)
    return info
  }

  const defaultTextStyle = child(pres, 'p:defaultTextStyle')
  const out: SlideModel[] = []
  slideParts.forEach((part, index) => {
    options.onProgress?.(index / Math.max(1, slideParts.length))
    const root = pkg.xml(part)
    if (!root) return
    const layoutRel = pkg.relsOfType(part, REL.slideLayout)[0]
    const layout = layoutRel ? loadLayout(layoutRel.target) : undefined
    const master = layout?.master ?? loadMaster(firstMaster(pkg, presPart))
    const clrMap = overrideMap(root, layout?.clrMap ?? master.clrMap)
    const theme = master.theme
    const colors: ColorContext = { scheme: theme.colors, map: clrMap }
    const ctxFor = (p: string): PartContext => ({ pkg, part: p, colors, theme })
    const presCtx = ctxFor(presPart)
    const base = { slides, defaultTextStyle, master, layout, presCtx, warnings }

    const elements: SlideElement[] = []
    const slideShowsMaster = root.a.showMasterSp !== '0'
    const layoutShowsMaster = layout?.root.a.showMasterSp !== '0'
    if (slideShowsMaster && layoutShowsMaster)
      elements.push(...parseTree(child(master.root, 'p:cSld'), { ...base, ctx: ctxFor(master.part), idPrefix: 'm:', kind: 'master' }, true))
    if (slideShowsMaster && layout)
      elements.push(...parseTree(child(layout.root, 'p:cSld'), { ...base, ctx: ctxFor(layout.part), idPrefix: 'l:', kind: 'layout' }, true))
    const slideScope: Scope = { ...base, ctx: ctxFor(part), idPrefix: '', kind: 'slide' }
    elements.push(...parseTree(child(root, 'p:cSld'), slideScope, false))

    const background =
      parseBackground(child(root, 'p:cSld'), ctxFor(part)) ??
      (layout ? parseBackground(child(layout.root, 'p:cSld'), ctxFor(layout.part)) : undefined) ??
      parseBackground(child(master.root, 'p:cSld'), ctxFor(master.part)) ?? { type: 'solid', color: 'rgb(255, 255, 255)' }

    collectFonts(elements, fonts)
    const transitionNode = child(root, 'p:transition')
    const advTm = transitionNode?.a.advTm
    out.push({
      index,
      number: index + firstNum,
      hidden: root.a.show === '0',
      background,
      elements,
      transition: parseTransition(transitionNode),
      timing: show.showAnimation ? parseTiming(child(root, 'p:timing'), slideScope.idPrefix) : { steps: [], interactive: [], initiallyHidden: [] },
      advanceOnClick: transitionNode?.a.advClick !== '0',
      advanceAfterMs: advTm !== undefined ? Number(advTm) : undefined,
      partName: part,
    })
  })
  options.onProgress?.(1)

  const embeddedFonts: EmbeddedFont[] = []
  for (const f of children(child(pres, 'p:embeddedFontLst'), 'p:embeddedFont')) {
    const typeface = child(f, 'p:font')?.a.typeface
    if (!typeface) continue
    for (const style of ['regular', 'bold', 'italic', 'boldItalic'] as const) {
      const rel = pkg.rel(presPart, child(f, `p:${style}`)?.a['r:id'])
      if (rel && !rel.external && pkg.has(rel.target))
        embeddedFonts.push({ typeface, style, src: { part: rel.target, contentType: 'application/x-fontdata' } })
    }
  }

  return {
    deck: {
      width,
      height,
      slides: out,
      show,
      fonts: [...fonts],
      embeddedFonts,
      warnings: [...warnings],
    },
    pkg,
  }
}

export interface ParsedDeck {
  deck: DeckModel
  /** the package stays available so media is read lazily */
  pkg: OpcPackage
}

function firstMaster(pkg: OpcPackage, presPart: string) {
  return pkg.relsOfType(presPart, REL.slideMaster)[0]?.target ?? 'ppt/slideMasters/slideMaster1.xml'
}

function overrideMap(root: XNode, inherited: Record<string, string>) {
  const ovr = path(root, 'p:clrMapOvr', 'a:overrideClrMapping')
  return ovr ? { ...ovr.a } : inherited
}

function collectPlaceholders(root: XNode): Placeholder[] {
  const out: Placeholder[] = []
  const walk = (tree: XNode | undefined) => {
    for (const n of tree?.c ?? []) {
      const ph = nvPr(n) && child(nvPr(n), 'p:ph')
      if (ph) out.push({ type: ph.a.type ?? 'body', idx: ph.a.idx, node: n })
      if (n.n === 'p:grpSp') walk(n)
    }
  }
  walk(path(root, 'p:cSld', 'p:spTree'))
  return out
}

function nvPr(n: XNode): XNode | undefined {
  const nv = n.c.find((c) => c.n.startsWith('p:nv') && c.n.endsWith('Pr'))
  return child(nv, 'p:nvPr')
}

function cNvPr(n: XNode): XNode | undefined {
  const nv = n.c.find((c) => c.n.startsWith('p:nv') && c.n.endsWith('Pr'))
  return child(nv, 'p:cNvPr')
}

const MASTER_TYPE: Record<string, string> = { ctrTitle: 'title', title: 'title', dt: 'dt', ftr: 'ftr', sldNum: 'sldNum' }

function findPlaceholder(list: Placeholder[] | undefined, type: string, idx: string | undefined, byTypeOnly = false) {
  if (!list) return undefined
  if (!byTypeOnly && idx !== undefined) {
    const m = list.find((p) => p.idx === idx)
    if (m) return m
  }
  const t = type
  return (
    list.find((p) => p.type === t) ??
    (t === 'ctrTitle' ? list.find((p) => p.type === 'title') : undefined) ??
    (t === 'title' ? list.find((p) => p.type === 'ctrTitle') : undefined) ??
    (t === 'subTitle' || t === 'obj' ? list.find((p) => p.type === 'body') : undefined)
  )
}

function parseBackground(cSld: XNode | undefined, ctx: PartContext): Fill | undefined {
  const bg = child(cSld, 'p:bg')
  if (!bg) return undefined
  const bgPr = child(bg, 'p:bgPr')
  if (bgPr) return parseFill(fillChild(bgPr), ctx)
  const ref = child(bg, 'p:bgRef')
  if (ref) {
    const style = parseStyleRefs({ n: 'p:style', a: {}, c: [{ ...ref, n: 'a:fillRef' }], t: '' }, ctx)
    return style.fill
  }
  return undefined
}

function parseTree(cSld: XNode | undefined, scope: Scope, skipPlaceholders: boolean): SlideElement[] {
  const tree = child(cSld, 'p:spTree')
  return parseChildren(tree, scope, IDENTITY, skipPlaceholders)
}

function parseChildren(tree: XNode | undefined, scope: Scope, tf: Transform, skipPlaceholders: boolean): SlideElement[] {
  const out: SlideElement[] = []
  for (const n of tree?.c ?? []) {
    if (skipPlaceholders && nvPr(n) && child(nvPr(n), 'p:ph')) continue
    try {
      const el = parseElement(n, scope, tf, skipPlaceholders)
      if (el) out.push(el)
    } catch (err) {
      scope.warnings.add(`Skipped an object that could not be read (${n.n}): ${(err as Error).message}`)
    }
  }
  return out
}

interface Box {
  x: number
  y: number
  w: number
  h: number
  rot: number
  flipH: boolean
  flipV: boolean
}

function readXfrm(x: XNode | undefined): Box | undefined {
  if (!x) return undefined
  const off = child(x, 'a:off')
  const ext = child(x, 'a:ext')
  if (!off && !ext) return undefined
  return {
    x: emu(off?.a.x),
    y: emu(off?.a.y),
    w: emu(ext?.a.cx),
    h: emu(ext?.a.cy),
    rot: Number(x.a.rot ?? 0) / 60000,
    flipH: x.a.flipH === '1',
    flipV: x.a.flipV === '1',
  }
}

function applyTf(b: Box, tf: Transform): Box {
  return { ...b, x: (b.x - tf.ox) * tf.sx, y: (b.y - tf.oy) * tf.sy, w: b.w * tf.sx, h: b.h * tf.sy }
}

interface Inherited {
  layoutPh?: Placeholder
  masterPh?: Placeholder
  type?: string
  idx?: string
}

function placeholderChain(n: XNode, scope: Scope): Inherited {
  const ph = nvPr(n) && child(nvPr(n), 'p:ph')
  if (!ph) return {}
  const type = ph.a.type ?? 'obj'
  const idx = ph.a.idx
  if (scope.kind === 'master') return { type, idx }
  const layoutPh = scope.kind === 'slide' ? findPlaceholder(scope.layout?.placeholders, type, idx) : undefined
  const masterType = MASTER_TYPE[type] ?? 'body'
  const masterPh = findPlaceholder(scope.master.placeholders, masterType, undefined, true)
  return { layoutPh, masterPh, type, idx }
}

function textLayers(scope: Scope, inh: Inherited, isPlaceholder: boolean): TextLayer[] {
  const masterCtx: PartContext = { ...scope.ctx, part: scope.master.part }
  const layers: TextLayer[] = []
  if (!isPlaceholder) {
    layers.push({ node: scope.defaultTextStyle, ctx: scope.presCtx })
    layers.push({ node: scope.master.txStyles.other, ctx: masterCtx })
    return layers
  }
  const t = inh.type ?? 'obj'
  const style = t === 'title' || t === 'ctrTitle' ? scope.master.txStyles.title : ['dt', 'ftr', 'sldNum'].includes(t) ? scope.master.txStyles.other : scope.master.txStyles.body
  layers.push({ node: style, ctx: masterCtx })
  if (inh.masterPh) layers.push({ node: path(inh.masterPh.node, 'p:txBody', 'a:lstStyle'), ctx: masterCtx })
  if (inh.layoutPh && scope.layout)
    layers.push({ node: path(inh.layoutPh.node, 'p:txBody', 'a:lstStyle'), ctx: { ...scope.ctx, part: scope.layout.part } })
  return layers
}

function bodyChain(inh: Inherited): XNode[] {
  const chain: XNode[] = []
  const m = path(inh.masterPh?.node, 'p:txBody', 'a:bodyPr')
  const l = path(inh.layoutPh?.node, 'p:txBody', 'a:bodyPr')
  if (m) chain.push(m)
  if (l) chain.push(l)
  return chain
}

function parseElement(n: XNode, scope: Scope, tf: Transform, skipPlaceholders: boolean): SlideElement | undefined {
  switch (n.n) {
    case 'p:sp':
    case 'p:cxnSp':
      return parseShape(n, scope, tf)
    case 'p:pic':
      return parsePicture(n, scope, tf)
    case 'p:grpSp':
      return parseGroup(n, scope, tf, skipPlaceholders)
    case 'p:graphicFrame':
      return parseGraphicFrame(n, scope, tf)
    case 'p:contentPart':
      scope.warnings.add('Ink drawings are not shown.')
      return undefined
    default:
      return undefined
  }
}

function baseInfo(n: XNode, scope: Scope, box: Box) {
  const c = cNvPr(n)
  return {
    id: scope.idPrefix + (c?.a.id ?? Math.random().toString(36).slice(2)),
    name: c?.a.name ?? '',
    descr: c?.a.descr,
    ...box,
    hidden: c?.a.hidden === '1',
    action: parseAction(child(c, 'a:hlinkClick'), scope.ctx, scope.slides),
    hoverAction: parseAction(child(c, 'a:hlinkHover'), scope.ctx, scope.slides),
  }
}

function parseShape(n: XNode, scope: Scope, tf: Transform): ShapeElement | undefined {
  const inh = placeholderChain(n, scope)
  const isPh = inh.type !== undefined
  const spPr = child(n, 'p:spPr')
  const lSpPr = child(inh.layoutPh?.node, 'p:spPr')
  const mSpPr = child(inh.masterPh?.node, 'p:spPr')
  const box0 = readXfrm(child(spPr, 'a:xfrm')) ?? readXfrm(child(lSpPr, 'a:xfrm')) ?? readXfrm(child(mSpPr, 'a:xfrm'))
  if (!box0) return undefined
  const box = applyTf(box0, tf)

  const style = parseStyleRefs(child(n, 'p:style'), scope.ctx)
  const geoNode =
    child(spPr, 'a:prstGeom') ?? child(spPr, 'a:custGeom') ?? child(lSpPr, 'a:prstGeom') ?? child(lSpPr, 'a:custGeom') ?? child(mSpPr, 'a:prstGeom')
  const geometry = buildGeometry(geoNode ?? { n: 'a:prstGeom', a: { prst: 'rect' }, c: [], t: '' }, box.w, box.h)

  const masterCtx = { ...scope.ctx, part: scope.master.part }
  const layoutCtx = scope.layout ? { ...scope.ctx, part: scope.layout.part } : scope.ctx
  const fill =
    parseFill(fillChild(spPr), scope.ctx) ??
    parseFill(fillChild(lSpPr), layoutCtx) ??
    parseFill(fillChild(mSpPr), masterCtx) ??
    style.fill ?? { type: 'none' }
  let line = style.line
  line = parseLine(child(mSpPr, 'a:ln'), masterCtx, line)
  line = parseLine(child(lSpPr, 'a:ln'), layoutCtx, line)
  line = parseLine(child(spPr, 'a:ln'), scope.ctx, line)
  const effects = child(spPr, 'a:effectLst')
    ? parseEffects(spPr, scope.ctx.colors)
    : child(lSpPr, 'a:effectLst')
      ? parseEffects(lSpPr, scope.ctx.colors)
      : style.effects ?? {}

  const txBody = child(n, 'p:txBody')
  let text: TextBody | undefined
  if (txBody) {
    text = parseTextBody(txBody, {
      layers: textLayers(scope, inh, isPh),
      bodyChain: bodyChain(inh),
      ctx: scope.ctx,
      slides: scope.slides,
      style,
    })
    // map text rect into the geometry's text rectangle
  }
  return {
    kind: 'shape',
    ...baseInfo(n, scope, box),
    placeholder: isPh ? { type: inh.type!, idx: inh.idx } : undefined,
    geometry,
    fill,
    line: line && line.fill.type !== 'none' ? line : undefined,
    effects,
    text,
    connector: n.n === 'p:cxnSp',
  }
}

function parseMedia(n: XNode, scope: Scope): MediaInfo | undefined {
  const pr = nvPr(n)
  if (!pr) return undefined
  const video = child(pr, 'a:videoFile')
  const audio = child(pr, 'a:audioFile') ?? child(pr, 'a:wavAudioFile')
  const media = find(pr, 'p14:media')
  if (!video && !audio && !media) return undefined
  const kind: MediaInfo['kind'] = audio && !video ? 'audio' : 'video'
  const embedId = media?.a['r:embed']
  const linkId = (video ?? audio)?.a['r:link'] ?? (video ?? audio)?.a['r:embed']
  let src = mediaRef(scope.ctx, embedId) ?? mediaRef(scope.ctx, linkId)
  let externalUrl: string | undefined
  if (!src) {
    const rel = scope.ctx.pkg.rel(scope.ctx.part, linkId)
    if (rel?.external) externalUrl = rel.target
  }
  if (src && kind === 'video' && !/^video\//.test(src.contentType)) src = { ...src, contentType: guessMediaType(src.part, 'video') }
  if (src && kind === 'audio' && !/^audio\//.test(src.contentType)) src = { ...src, contentType: guessMediaType(src.part, 'audio') }
  const trim = media && child(media, 'p14:trim')
  return {
    kind,
    src,
    externalUrl,
    loop: false,
    trimStart: Number(trim?.a.st ?? 0),
    trimEnd: Number(trim?.a.end ?? 0),
    volume: 1,
    hideWhenStopped: false,
    fullScreen: false,
  }
}

function guessMediaType(part: string, kind: 'video' | 'audio') {
  const ext = part.slice(part.lastIndexOf('.') + 1).toLowerCase()
  const map: Record<string, string> = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', wma: 'audio/x-ms-wma', wmv: 'video/x-ms-wmv', avi: 'video/x-msvideo' }
  return map[ext] ?? `${kind}/${ext}`
}

function parsePicture(n: XNode, scope: Scope, tf: Transform, frameBox?: Box): PictureElement | undefined {
  const inh = placeholderChain(n, scope)
  const spPr = child(n, 'p:spPr')
  const lSpPr = child(inh.layoutPh?.node, 'p:spPr')
  const mSpPr = child(inh.masterPh?.node, 'p:spPr')
  const box0 = frameBox ?? readXfrm(child(spPr, 'a:xfrm')) ?? readXfrm(child(lSpPr, 'a:xfrm')) ?? readXfrm(child(mSpPr, 'a:xfrm'))
  if (!box0) return undefined
  const box = applyTf(box0, tf)
  const blipFill = child(n, 'p:blipFill')
  const blip = child(blipFill, 'a:blip')
  const src = mediaRef(scope.ctx, blip?.a['r:embed'] ?? blip?.a['r:link'])
  const srcRect = child(blipFill, 'a:srcRect')
  const pct = (v?: string) => (v ? Number(v) / 100000 : 0)
  const crop: Rect = { l: pct(srcRect?.a.l), t: pct(srcRect?.a.t), r: pct(srcRect?.a.r), b: pct(srcRect?.a.b) }
  const style = parseStyleRefs(child(n, 'p:style'), scope.ctx)
  const geoNode = child(spPr, 'a:prstGeom') ?? child(spPr, 'a:custGeom')
  const geometry = geoNode && !(geoNode.n === 'a:prstGeom' && geoNode.a.prst === 'rect') ? buildGeometry(geoNode, box.w, box.h) : undefined
  let line = style.line
  line = parseLine(child(spPr, 'a:ln'), scope.ctx, line)
  const tile = child(blipFill, 'a:tile') ? parseFill(blipFill ? { ...blipFill, n: 'a:blipFill' } : undefined, scope.ctx) : undefined
  return {
    kind: 'picture',
    ...baseInfo(n, scope, box),
    placeholder: inh.type ? { type: inh.type, idx: inh.idx } : undefined,
    src,
    crop,
    effects: child(spPr, 'a:effectLst') ? parseEffects(spPr, scope.ctx.colors) : style.effects ?? {},
    imageEffects: imageEffects(blip, scope.ctx.colors),
    geometry,
    line: line && line.fill.type !== 'none' ? line : undefined,
    fill: parseFill(fillChild(spPr), scope.ctx) ?? { type: 'none' },
    media: parseMedia(n, scope),
    tile: tile?.type === 'image' && tile.mode === 'tile' ? tile : undefined,
  }
}

function parseGroup(n: XNode, scope: Scope, tf: Transform, skipPlaceholders: boolean): GroupElement | undefined {
  const grpSpPr = child(n, 'p:grpSpPr')
  const x = child(grpSpPr, 'a:xfrm')
  const box0 = readXfrm(x)
  const chOff = child(x, 'a:chOff')
  const chExt = child(x, 'a:chExt')
  const box = box0 ? applyTf(box0, tf) : { x: 0, y: 0, w: 0, h: 0, rot: 0, flipH: false, flipV: false }
  const cw = emu(chExt?.a.cx, box0?.w ?? 0)
  const ch = emu(chExt?.a.cy, box0?.h ?? 0)
  const inner: Transform = {
    ox: emu(chOff?.a.x, box0?.x ?? 0),
    oy: emu(chOff?.a.y, box0?.y ?? 0),
    sx: cw ? box.w / cw : 1,
    sy: ch ? box.h / ch : 1,
  }
  const kids = parseChildren(n, scope, inner, skipPlaceholders)
  return {
    kind: 'group',
    ...baseInfo(n, scope, box),
    fill: parseFill(fillChild(grpSpPr), scope.ctx) ?? { type: 'none' },
    effects: parseEffects(grpSpPr, scope.ctx.colors),
    children: kids,
  }
}

function parseGraphicFrame(n: XNode, scope: Scope, tf: Transform): SlideElement | undefined {
  const inh = placeholderChain(n, scope)
  const box0 =
    readXfrm(child(n, 'p:xfrm')) ??
    readXfrm(child(child(inh.layoutPh?.node, 'p:spPr'), 'a:xfrm')) ??
    readXfrm(child(child(inh.masterPh?.node, 'p:spPr'), 'a:xfrm'))
  if (!box0) return undefined
  const box = applyTf(box0, tf)
  const data = path(n, 'a:graphic', 'a:graphicData')
  const uri = data?.a.uri ?? ''
  const info = baseInfo(n, scope, box)
  if (uri.endsWith('/table')) {
    const tbl = child(data, 'a:tbl')
    if (!tbl) return undefined
    return parseTable(tbl, info, scope.ctx, scope.slides, [
      { node: scope.defaultTextStyle, ctx: scope.presCtx },
    ])
  }
  if (uri.endsWith('/chart')) {
    const rel = scope.ctx.pkg.rel(scope.ctx.part, child(data, 'c:chart')?.a['r:id'])
    if (!rel) return undefined
    const chart = parseChart(rel.target, { ...scope.ctx, part: rel.target })
    return { kind: 'chart', ...info, chart }
  }
  if (uri.endsWith('/diagram')) {
    return parseDiagram(data!, scope, info, box)
  }
  if (uri.endsWith('/ole') || find(data, 'p:oleObj')) {
    const pic = find(data, 'p:pic')
    if (pic) return parsePicture(pic, scope, IDENTITY, box)
    scope.warnings.add('An embedded object without a preview image is not shown.')
    return undefined
  }
  // chartex (newer chart types) and others: use any fallback picture
  const pic = find(data, 'p:pic')
  if (pic) return parsePicture(pic, scope, IDENTITY, box)
  scope.warnings.add(`An object of an unsupported type is not shown (${uri.split('/').pop()}).`)
  return undefined
}

/** SmartArt: draws the pre-laid-out shapes PowerPoint stores in the diagram drawing part. */
function parseDiagram(data: XNode, scope: Scope, info: ReturnType<typeof baseInfo>, box: Box): SlideElement | undefined {
  const relIds = child(data, 'dgm:relIds')
  const pkg = scope.ctx.pkg
  let drawingPart: string | undefined
  const dm = pkg.rel(scope.ctx.part, relIds?.a['r:dm'])
  if (dm) {
    const dmRoot = pkg.xml(dm.target)
    const ext = find(dmRoot, 'dsp:dataModelExt')
    const rel = pkg.rel(scope.ctx.part, ext?.a.relId)
    if (rel) drawingPart = rel.target
  }
  if (!drawingPart) {
    const candidates = pkg.relsOfType(scope.ctx.part, REL.diagramDrawing)
    drawingPart = candidates[0]?.target
  }
  const drawing = drawingPart ? pkg.xml(drawingPart) : undefined
  const tree = find(drawing, 'dsp:spTree')
  if (!tree || !drawingPart) {
    scope.warnings.add('A SmartArt graphic without saved drawing data is not shown.')
    return undefined
  }
  const converted = renameDsp(tree)
  const drawingScope: Scope = { ...scope, ctx: { ...scope.ctx, part: drawingPart }, idPrefix: `${info.id}:` }
  const tf: Transform = { ox: 0, oy: 0, sx: 1, sy: 1 }
  const kids: SlideElement[] = []
  for (const n of converted.c) {
    const el = parseElement(n, drawingScope, tf, false)
    if (el) kids.push(el)
    // dsp:txXfrm places the text in its own rectangle
    const txXfrm = readXfrm(child(n, 'p:txXfrm'))
    if (el && el.kind === 'shape' && el.text && txXfrm) {
      kids.push({ ...el, id: `${el.id}:t`, ...txXfrm, geometry: undefined, fill: { type: 'none' }, line: undefined, effects: {} })
      el.text = undefined
    }
  }
  return { kind: 'group', ...info, ...box, fill: { type: 'none' }, effects: {}, children: kids }
}

function renameDsp(node: XNode): XNode {
  const n = node.n.startsWith('dsp:') ? `p:${node.n.slice(4)}` : node.n
  return { ...node, n, c: node.c.map(renameDsp) }
}

function collectFonts(elements: SlideElement[], out: Set<string>) {
  const addBody = (t?: TextBody) => {
    for (const p of t?.paragraphs ?? []) {
      for (const r of p.runs) {
        if (r.props.font.latin) out.add(r.props.font.latin)
        if (r.props.font.ea) out.add(r.props.font.ea)
      }
      if (p.bullet.type === 'char' && p.bullet.font) out.add(p.bullet.font)
    }
  }
  for (const el of elements) {
    if (el.kind === 'shape') addBody(el.text)
    else if (el.kind === 'group') collectFonts(el.children, out)
    else if (el.kind === 'table') for (const r of el.rows) for (const c of r.cells) addBody(c.text)
  }
}
