import { colorChild, css, resolveCss } from './color'
import { fillChild, parseFill, parseLine, type PartContext } from './fill'
import type { ChartModel, ChartSeries } from './model'
import { parseTextBody } from './text'
import { child, children, find, type XNode } from './xml'

const TYPES: Record<string, ChartModel['type']> = {
  'c:barChart': 'bar',
  'c:bar3DChart': 'bar',
  'c:lineChart': 'line',
  'c:line3DChart': 'line',
  'c:stockChart': 'line',
  'c:pieChart': 'pie',
  'c:pie3DChart': 'pie',
  'c:ofPieChart': 'pie',
  'c:doughnutChart': 'doughnut',
  'c:areaChart': 'area',
  'c:area3DChart': 'area',
  'c:scatterChart': 'scatter',
  'c:radarChart': 'radar',
  'c:bubbleChart': 'bubble',
}

function cache(node: XNode | undefined): (string | null)[] {
  const c = find(node, 'c:strCache') ?? find(node, 'c:numCache') ?? find(node, 'c:strLit') ?? find(node, 'c:numLit')
  if (!c) {
    // multi-level categories: use the innermost level
    const lvl = find(node, 'c:lvl')
    if (lvl) {
      const pts = children(lvl, 'c:pt')
      return pts.map((p) => child(p, 'c:v')?.t ?? null)
    }
    return []
  }
  const count = Number(child(c, 'c:ptCount')?.a.val ?? 0)
  const out: (string | null)[] = Array.from({ length: count }, () => null)
  for (const pt of children(c, 'c:pt')) {
    const i = Number(pt.a.idx ?? 0)
    out[i] = child(pt, 'c:v')?.t ?? null
  }
  return out
}

const numbers = (vals: (string | null)[]) => vals.map((v) => (v === null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v)))

export function parseChart(part: string, ctx: PartContext): ChartModel {
  const root = ctx.pkg.xml(part)
  const chart = child(root, 'c:chart')
  const plot = child(chart, 'c:plotArea')
  const group = plot?.c.find((c) => c.n in TYPES)
  const accents = ['accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6']
  const accentColor = (i: number) => {
    const base = ctx.colors.scheme[accents[i % 6]] ?? ctx.theme.colors[accents[i % 6]]
    const cycle = Math.floor(i / 6)
    if (!base) return 'rgb(68, 114, 196)'
    if (cycle === 0) return css(base)
    const k = cycle % 2 === 1 ? 0.6 : 1.4
    return css({ r: Math.min(255, base.r * k), g: Math.min(255, base.g * k), b: Math.min(255, base.b * k), a: 1 })
  }
  const txPr = child(root, 'c:txPr')
  const defRPr = find(txPr, 'a:defRPr')
  const textColor = resolveCss(colorChild(fillChild(defRPr)), ctx.colors) ?? 'rgb(89, 89, 89)'
  const fontSize = defRPr?.a.sz ? Number(defRPr.a.sz) / 100 : 10
  const fontFamily = find(defRPr, 'a:latin')?.a.typeface

  const model: ChartModel = {
    type: group ? TYPES[group.n] : 'unsupported',
    barDir: (child(group, 'c:barDir')?.a.val as ChartModel['barDir']) ?? 'col',
    grouping: (child(group, 'c:grouping')?.a.val as ChartModel['grouping']) ?? 'clustered',
    categories: [],
    series: [],
    holeSize: Number(child(group, 'c:holeSize')?.a.val ?? 50) / 100,
    firstSliceAngle: Number(child(group, 'c:firstSliceAng')?.a.val ?? 0),
    gapWidth: Number(child(group, 'c:gapWidth')?.a.val ?? 150) / 100,
    overlap: Number(child(group, 'c:overlap')?.a.val ?? 0) / 100,
    valueAxis: { gridlines: false, visible: true, color: textColor, fontSize },
    categoryAxis: { visible: true, color: textColor, fontSize },
    dataLabels: { show: false, showPercent: false, showValue: false, showCategory: false, fontSize, color: textColor },
    plotFill: parseFill(fillChild(child(plot, 'c:spPr')), ctx) ?? { type: 'none' },
    chartFill: parseFill(fillChild(child(root, 'c:spPr')), ctx) ?? { type: 'none' },
    textColor,
    fontFamily,
    smooth: false,
  }
  if (!group) return model

  const varyColors = child(group, 'c:varyColors')?.a.val === '1'
  const isPie = model.type === 'pie' || model.type === 'doughnut'
  const sers = children(group, 'c:ser')
  sers.forEach((ser, i) => {
    const idx = Number(child(ser, 'c:idx')?.a.val ?? i)
    const spPr = child(ser, 'c:spPr')
    const fill = parseFill(fillChild(spPr), ctx)
    const line = parseLine(child(spPr, 'a:ln'), ctx)
    const color =
      fill?.type === 'solid' ? fill.color : line?.fill.type === 'solid' && (model.type === 'line' || model.type === 'scatter' || model.type === 'radar') ? line.fill.color : accentColor(idx)
    const catNode = child(ser, 'c:cat') ?? child(ser, 'c:xVal')
    const cats = cache(catNode).map((v) => v ?? '')
    if (cats.length > model.categories.length) model.categories = cats
    const values = numbers(cache(child(ser, 'c:val') ?? child(ser, 'c:yVal')))
    const series: ChartSeries = {
      name: cache(child(ser, 'c:tx'))[0] ?? child(child(ser, 'c:tx'), 'c:v')?.t ?? `Series ${i + 1}`,
      color,
      line: line && line.fill.type !== 'none' ? line : undefined,
      values,
      xValues: model.type === 'scatter' || model.type === 'bubble' ? numbers(cache(child(ser, 'c:xVal'))) : undefined,
      bubbleSizes: model.type === 'bubble' ? numbers(cache(child(ser, 'c:bubbleSize'))) : undefined,
    }
    if (isPie || varyColors) {
      series.pointColors = values.map((_, p) => (isPie ? accentColor(p) : undefined))
      for (const dPt of children(ser, 'c:dPt')) {
        const p = Number(child(dPt, 'c:idx')?.a.val ?? 0)
        const f = parseFill(fillChild(child(dPt, 'c:spPr')), ctx)
        if (f?.type === 'solid') series.pointColors[p] = f.color
      }
    }
    const marker = child(ser, 'c:marker')
    if (marker && child(marker, 'c:symbol')?.a.val !== 'none') {
      const mf = parseFill(fillChild(child(marker, 'c:spPr')), ctx)
      series.marker = {
        symbol: child(marker, 'c:symbol')?.a.val ?? 'circle',
        size: Number(child(marker, 'c:size')?.a.val ?? 5),
        color: mf?.type === 'solid' ? mf.color : color,
      }
    } else if (model.type === 'line' && !marker) {
      series.marker = { symbol: 'circle', size: 5, color }
    }
    const dLbls = child(ser, 'c:dLbls') ?? child(group, 'c:dLbls')
    if (dLbls && child(dLbls, 'c:delete')?.a.val !== '1') {
      const on = (n: string) => child(dLbls, n)?.a.val === '1'
      if (on('c:showVal') || on('c:showPercent') || on('c:showCatName')) {
        series.labels = true
        model.dataLabels = {
          ...model.dataLabels,
          show: true,
          showValue: on('c:showVal'),
          showPercent: on('c:showPercent'),
          showCategory: on('c:showCatName'),
        }
      }
    }
    if (child(ser, 'c:smooth')?.a.val === '1') model.smooth = true
    model.series.push(series)
  })

  const valAx = child(plot, 'c:valAx')
  if (valAx) {
    const scaling = child(valAx, 'c:scaling')
    const min = child(scaling, 'c:min')?.a.val
    const max = child(scaling, 'c:max')?.a.val
    model.valueAxis = {
      ...model.valueAxis,
      min: min !== undefined ? Number(min) : undefined,
      max: max !== undefined ? Number(max) : undefined,
      gridlines: !!child(valAx, 'c:majorGridlines'),
      numFmt: child(valAx, 'c:numFmt')?.a.formatCode,
      visible: child(valAx, 'c:delete')?.a.val !== '1',
    }
  }
  const catAx = child(plot, 'c:catAx') ?? child(plot, 'c:dateAx')
  if (catAx) model.categoryAxis = { ...model.categoryAxis, visible: child(catAx, 'c:delete')?.a.val !== '1' }
  const legend = child(chart, 'c:legend')
  if (legend) model.legend = { pos: (child(legend, 'c:legendPos')?.a.val as 'r') ?? 'r' }

  const title = child(chart, 'c:title')
  const autoDeleted = child(chart, 'c:autoTitleDeleted')?.a.val === '1'
  if (title) {
    const rich = find(title, 'c:rich')
    if (rich) model.title = parseTextBody({ ...rich, n: 'a:txBody' }, { layers: [], bodyChain: [], ctx, slides: new Map() })
    else if (sers.length === 1 && !autoDeleted)
      model.title = textOnly(model.series[0].name, fontSize * 1.4, textColor)
  } else if (!autoDeleted && sers.length === 1 && isPie) {
    model.title = textOnly(model.series[0].name, fontSize * 1.4, textColor)
  }
  return model
}

function textOnly(text: string, size: number, color: string): ChartModel['title'] {
  return {
    insets: { l: 0, t: 0, r: 0, b: 0 },
    anchor: 't',
    anchorCtr: false,
    wrap: true,
    vert: 'horz',
    rot: 0,
    upright: false,
    autofit: { type: 'none', fontScale: 1, lnSpcReduction: 0 },
    columns: { count: 1, spacing: 0 },
    paragraphs: [
      {
        align: 'ctr',
        level: 0,
        marL: 0,
        indent: 0,
        lineSpacing: { pct: 1 },
        spaceBefore: {},
        spaceAfter: {},
        bullet: { type: 'none' },
        rtl: false,
        defTab: 72,
        tabs: [],
        fontAlign: 'auto',
        index: 0,
        runs: [
          {
            kind: 'text',
            text,
            props: {
              size,
              bold: false,
              italic: false,
              underline: 'none',
              strike: 'noStrike',
              baseline: 0,
              caps: 'none',
              spacing: 0,
              fill: { type: 'solid', color },
              font: {},
            },
          },
        ],
        endProps: {
          size,
          bold: false,
          italic: false,
          underline: 'none',
          strike: 'noStrike',
          baseline: 0,
          caps: 'none',
          spacing: 0,
          fill: { type: 'solid', color },
          font: {},
        },
      },
    ],
  }
}
