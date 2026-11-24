import type { SlideIndex } from './actions'
import { colorChild, css, resolveColor } from './color'
import { emu, fillChild, parseFill, parseLine, type PartContext } from './fill'
import type { Fill, Line, TableCell, TableElement, TextBody } from './model'
import { REL, type OpcPackage } from './package'
import { parseTextBody, type TextLayer } from './text'
import { child, children, type XNode } from './xml'

const styleCache = new WeakMap<OpcPackage, Map<string, XNode>>()

function tableStyles(pkg: OpcPackage): Map<string, XNode> {
  const hit = styleCache.get(pkg)
  if (hit) return hit
  const map = new Map<string, XNode>()
  const pres = pkg.relsOfType('', REL.officeDocument)[0]?.target
  const rel = pres ? pkg.relsOfType(pres, REL.tableStyles)[0] : undefined
  const root = rel ? pkg.xml(rel.target) : undefined
  for (const s of children(root, 'a:tblStyle')) if (s.a.styleId) map.set(s.a.styleId.toUpperCase(), s)
  styleCache.set(pkg, map)
  return map
}

/** PowerPoint's default table style, used when a deck references it without defining it. */
function builtInStyle(id: string): XNode | undefined {
  const accent = BUILT_IN[id.toUpperCase()]
  if (!accent) return undefined
  const scheme = (val: string, mods: [string, string][] = []): XNode => ({
    n: 'a:schemeClr',
    a: { val },
    c: mods.map(([n, v]) => ({ n: `a:${n}`, a: { val: v }, c: [], t: '' })),
    t: '',
  })
  const solid = (c: XNode): XNode => ({ n: 'a:solidFill', a: {}, c: [c], t: '' })
  const ln = (c: XNode, w = '12700'): XNode => ({ n: 'a:ln', a: { w }, c: [solid(c)], t: '' })
  const part = (name: string, fill?: XNode, txt?: XNode, borders?: Record<string, XNode>): XNode => ({
    n: `a:${name}`,
    a: {},
    c: [
      ...(txt ? [txt] : []),
      {
        n: 'a:tcStyle',
        a: {},
        c: [
          ...(borders ? [{ n: 'a:tcBdr', a: {}, c: Object.entries(borders).map(([k, v]) => ({ n: `a:${k}`, a: {}, c: [v], t: '' })), t: '' }] : []),
          ...(fill ? [{ n: 'a:fill', a: {}, c: [fill], t: '' }] : []),
        ],
        t: '',
      },
    ],
    t: '',
  })
  const white = scheme('lt1')
  const bold = (c: XNode): XNode => ({ n: 'a:tcTxStyle', a: { b: 'on' }, c: [c], t: '' })
  const border = ln(white)
  return {
    n: 'a:tblStyle',
    a: { styleId: id },
    c: [
      part('wholeTbl', solid(scheme(accent, [['tint', '20000']])), { n: 'a:tcTxStyle', a: {}, c: [scheme('dk1')], t: '' }, {
        left: border, right: border, top: border, bottom: border, insideH: border, insideV: border,
      }),
      part('band1H', solid(scheme(accent, [['tint', '40000']]))),
      part('band1V', solid(scheme(accent, [['tint', '40000']]))),
      part('lastCol', solid(scheme(accent)), bold(white)),
      part('firstCol', solid(scheme(accent)), bold(white)),
      part('lastRow', solid(scheme(accent)), bold(white), { top: ln(white, '38100') }),
      part('firstRow', solid(scheme(accent)), bold(white), { bottom: ln(white, '38100') }),
    ],
    t: '',
  }
}

const BUILT_IN: Record<string, string> = {
  '{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}': 'accent1', // Medium Style 2 - Accent 1 (default)
  '{21E4AEA4-8DFA-4A89-87EB-49C32662AFE8}': 'accent2',
  '{F5AB1C69-6EDB-4FF4-983F-18BD219EF322}': 'accent3',
  '{00A15C55-8517-42AA-B614-E9B94910E393}': 'accent4',
  '{7DF18680-E054-41AD-8BC1-D1AEF772440D}': 'accent5',
  '{93296810-A885-4BE3-A3E7-6D5BEEA58F35}': 'accent6',
  '{073A0DAA-6AF3-43AB-8588-CEC1D06C72B9}': 'dk1', // Medium Style 2
}

interface PartStyle {
  fill?: Fill
  borders: Record<string, Line | null>
  text?: XNode
}

function partStyle(node: XNode | undefined, ctx: PartContext): PartStyle | undefined {
  if (!node) return undefined
  const tcStyle = child(node, 'a:tcStyle')
  const out: PartStyle = { borders: {} }
  const fillNode = child(tcStyle, 'a:fill')
  if (fillNode) out.fill = parseFill(fillChild(fillNode), ctx)
  const fillRef = child(tcStyle, 'a:fillRef')
  if (fillRef) {
    const idx = Number(fillRef.a.idx ?? 0)
    const phClr = resolveColor(colorChild(fillRef), ctx.colors)
    out.fill = idx > 0 ? parseFill(ctx.theme.fillStyles[idx - 1], ctx, { ...ctx.colors, phClr }) : phClr ? { type: 'solid', color: css(phClr) } : undefined
  }
  for (const b of child(tcStyle, 'a:tcBdr')?.c ?? []) {
    const name = b.n.slice(2)
    const ln = child(b, 'a:ln')
    if (ln) {
      const line = parseLine(ln, ctx)
      out.borders[name] = line && line.fill.type !== 'none' ? line : null
    }
    const lnRef = child(b, 'a:lnRef')
    if (lnRef) {
      const idx = Number(lnRef.a.idx ?? 0)
      const phClr = resolveColor(colorChild(lnRef), ctx.colors)
      const line = idx > 0 ? parseLine(ctx.theme.lineStyles[idx - 1], ctx, undefined, { ...ctx.colors, phClr }) : undefined
      out.borders[name] = line ?? null
    }
  }
  out.text = child(node, 'a:tcTxStyle')
  return out
}

/** Turns a:tcTxStyle into a list-style layer the text resolver understands. */
function textLayerFrom(tx: XNode | undefined): XNode | undefined {
  if (!tx) return undefined
  const attrs: Record<string, string> = {}
  if (tx.a.b === 'on') attrs.b = '1'
  if (tx.a.b === 'off') attrs.b = '0'
  if (tx.a.i === 'on') attrs.i = '1'
  if (tx.a.i === 'off') attrs.i = '0'
  const kids: XNode[] = []
  const color = colorChild(tx)
  if (color) kids.push({ n: 'a:solidFill', a: {}, c: [color], t: '' })
  const fontRef = child(tx, 'a:fontRef')
  if (fontRef) {
    const f = fontRef.a.idx === 'major' ? '+mj' : '+mn'
    kids.push({ n: 'a:latin', a: { typeface: `${f}-lt` }, c: [], t: '' })
    kids.push({ n: 'a:ea', a: { typeface: `${f}-ea` }, c: [], t: '' })
    const fc = colorChild(fontRef)
    if (fc && !color) kids.push({ n: 'a:solidFill', a: {}, c: [fc], t: '' })
  }
  const defRPr: XNode = { n: 'a:defRPr', a: attrs, c: kids, t: '' }
  return {
    n: 'a:lstStyle',
    a: {},
    c: Array.from({ length: 9 }, (_, i) => ({ n: `a:lvl${i + 1}pPr`, a: {}, c: [defRPr], t: '' })),
    t: '',
  }
}

type BaseInfo = Omit<TableElement, 'kind' | 'columns' | 'rows' | 'effects'>

export function parseTable(tbl: XNode, info: BaseInfo, ctx: PartContext, slides: SlideIndex, layers: TextLayer[]): TableElement {
  const tblPr = child(tbl, 'a:tblPr')
  const flags = {
    firstRow: tblPr?.a.firstRow === '1',
    lastRow: tblPr?.a.lastRow === '1',
    firstCol: tblPr?.a.firstCol === '1',
    lastCol: tblPr?.a.lastCol === '1',
    bandRow: tblPr?.a.bandRow === '1',
    bandCol: tblPr?.a.bandCol === '1',
  }
  const styleId = child(tblPr, 'a:tableStyleId')?.t.trim().toUpperCase()
  const styleNode = styleId ? tableStyles(ctx.pkg).get(styleId) ?? builtInStyle(styleId) : undefined
  const parts: Record<string, PartStyle | undefined> = {}
  for (const name of ['wholeTbl', 'band1H', 'band2H', 'band1V', 'band2V', 'lastCol', 'firstCol', 'lastRow', 'firstRow', 'seCell', 'swCell', 'neCell', 'nwCell'])
    parts[name] = partStyle(child(styleNode, `a:${name}`), ctx)
  const tableFill = parseFill(fillChild(tblPr), ctx)

  const columns = children(child(tbl, 'a:tblGrid'), 'a:gridCol').map((g) => emu(g.a.w))
  const rowNodes = children(tbl, 'a:tr')
  const nRows = rowNodes.length
  const nCols = columns.length

  const rows = rowNodes.map((tr, r) => {
    const cells: TableCell[] = children(tr, 'a:tc').map((tc, c) => {
      // which style parts apply to this cell, in increasing precedence.
      // `region` says which edges of the cell are outer edges of that part's area.
      type Region = 'table' | 'row' | 'col' | 'cell'
      const applied: { p: PartStyle; region: Region }[] = []
      const push = (p: PartStyle | undefined, region: Region) => p && applied.push({ p, region })
      push(parts.wholeTbl, 'table')
      const dataRow = r - (flags.firstRow ? 1 : 0)
      const dataCol = c - (flags.firstCol ? 1 : 0)
      if (flags.bandRow && dataRow >= 0 && !(flags.lastRow && r === nRows - 1)) push(dataRow % 2 === 0 ? parts.band1H : parts.band2H, 'row')
      if (flags.bandCol && dataCol >= 0 && !(flags.lastCol && c === nCols - 1)) push(dataCol % 2 === 0 ? parts.band1V : parts.band2V, 'col')
      if (flags.lastCol && c === nCols - 1) push(parts.lastCol, 'col')
      if (flags.firstCol && c === 0) push(parts.firstCol, 'col')
      if (flags.lastRow && r === nRows - 1) push(parts.lastRow, 'row')
      if (flags.firstRow && r === 0) push(parts.firstRow, 'row')
      if (flags.lastRow && flags.lastCol && r === nRows - 1 && c === nCols - 1) push(parts.seCell, 'cell')
      if (flags.lastRow && flags.firstCol && r === nRows - 1 && c === 0) push(parts.swCell, 'cell')
      if (flags.firstRow && flags.lastCol && r === 0 && c === nCols - 1) push(parts.neCell, 'cell')
      if (flags.firstRow && flags.firstCol && r === 0 && c === 0) push(parts.nwCell, 'cell')

      const span = Number(tc.a.gridSpan ?? 1)
      const atLeft = c === 0
      const atRight = c + span >= nCols
      const atTop = r === 0
      const atBottom = r === nRows - 1
      const border = (edge: 'left' | 'right' | 'top' | 'bottom'): Line | undefined => {
        const horizontalEdge = edge === 'top' || edge === 'bottom'
        const tableEdge = edge === 'left' ? atLeft : edge === 'right' ? atRight : edge === 'top' ? atTop : atBottom
        let line: Line | undefined
        for (const { p, region } of applied) {
          const outer =
            region === 'cell' ||
            tableEdge ||
            (region === 'row' && horizontalEdge) ||
            (region === 'col' && !horizontalEdge)
          const key = outer ? edge : horizontalEdge ? 'insideH' : 'insideV'
          if (key in p.borders) line = p.borders[key] ?? undefined
        }
        return line
      }
      const diagonal = (key: string): Line | undefined => {
        let line: Line | undefined
        for (const { p } of applied) if (key in p.borders) line = p.borders[key] ?? undefined
        return line
      }
      let fill: Fill = tableFill ?? { type: 'none' }
      for (const { p } of applied) if (p.fill) fill = p.fill
      const borders: TableCell['borders'] = {
        l: border('left'),
        r: border('right'),
        t: border('top'),
        b: border('bottom'),
        tl2br: diagonal('tl2br'),
        bl2tr: diagonal('tr2bl'),
      }

      const tcPr = child(tc, 'a:tcPr')
      const ownFill = parseFill(fillChild(tcPr), ctx)
      if (ownFill) fill = ownFill
      const lnOverride = (name: string, cur?: Line) => {
        const ln = child(tcPr, name)
        if (!ln) return cur
        const line = parseLine(ln, ctx)
        return line && line.fill.type !== 'none' ? line : undefined
      }
      borders.l = lnOverride('a:lnL', borders.l)
      borders.r = lnOverride('a:lnR', borders.r)
      borders.t = lnOverride('a:lnT', borders.t)
      borders.b = lnOverride('a:lnB', borders.b)
      borders.tl2br = lnOverride('a:lnTlToBr', borders.tl2br)
      borders.bl2tr = lnOverride('a:lnBlToTr', borders.bl2tr)

      const cellLayers = [...layers]
      for (const { p } of applied) {
        const layer = textLayerFrom(p.text)
        if (layer) cellLayers.push({ node: layer, ctx })
      }
      const margins = {
        l: emu(tcPr?.a.marL, 7.2),
        r: emu(tcPr?.a.marR, 7.2),
        t: emu(tcPr?.a.marT, 3.6),
        b: emu(tcPr?.a.marB, 3.6),
      }
      const text: TextBody | undefined = parseTextBody(child(tc, 'a:txBody'), {
        layers: cellLayers,
        bodyChain: [],
        ctx,
        slides,
        tableCell: true,
      })
      if (text) {
        text.insets = margins
        text.anchor = (tcPr?.a.anchor as TextBody['anchor']) ?? 't'
        if (tcPr?.a.vert) text.vert = tcPr.a.vert as TextBody['vert']
      }
      return {
        text,
        fill,
        borders,
        gridSpan: span,
        rowSpan: Number(tc.a.rowSpan ?? 1),
        hMerge: tc.a.hMerge === '1',
        vMerge: tc.a.vMerge === '1',
        margins,
        anchor: ((tcPr?.a.anchor as TableCell['anchor']) ?? 't'),
        vert: (tcPr?.a.vert as TableCell['vert']) ?? 'horz',
      }
    })
    return { h: emu(tr.a.h), cells }
  })
  return { kind: 'table', ...info, columns, rows, effects: {} }
}
