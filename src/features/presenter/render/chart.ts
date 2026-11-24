import type { ChartModel } from '../engine/model'
import type { MediaStore } from './media'
import { svgEl, svgPaint } from './paint'
import { renderTextBody } from './text'

/** Draws a chart from its cached values as SVG. */
export function renderChart(chart: ChartModel, w: number, h: number, media: MediaStore): HTMLElement {
  const holder = document.createElement('div')
  Object.assign(holder.style, { position: 'absolute', inset: '0' })
  const svg = svgEl('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}` })
  Object.assign(svg.style, { position: 'absolute', inset: '0', overflow: 'visible' })
  const defs = svgEl('defs')
  svg.appendChild(defs)
  if (chart.chartFill.type !== 'none') svg.appendChild(svgEl('rect', { width: w, height: h, fill: svgPaint(chart.chartFill, defs, w, h).paint }))
  const font = chart.fontFamily ? `"${chart.fontFamily}", "Carlito", "Noto Sans KR", sans-serif` : '"Carlito", "Noto Sans KR", sans-serif'
  const fontSize = chart.categoryAxis.fontSize

  let top = 6
  if (chart.title) {
    const titleH = Math.min(h * 0.18, fontSize * 2.6)
    holder.appendChild(
      renderTextBody(chart.title, { l: 0, t: 0, r: w, b: titleH }, { slideNumber: 0, media, addAction: () => 0 }, { h: false, v: false }, w, titleH)
    )
    top = titleH + 4
  }
  const legendItems = isPie(chart) ? chart.categories.map((c, i) => ({ name: c, color: chart.series[0]?.pointColors?.[i] ?? chart.series[0]?.color ?? '#888' })) : chart.series.map((s) => ({ name: s.name, color: s.color }))
  let plot = { x: 8, y: top, w: w - 16, h: h - top - 8 }
  if (chart.legend && legendItems.length) {
    const lw = Math.min(w * 0.28, 12 + Math.max(...legendItems.map((l) => l.name.length)) * fontSize * 0.6)
    const lh = fontSize * 1.6
    const g = svgEl('g', { 'font-size': fontSize, 'font-family': font, fill: chart.textColor })
    const pos = chart.legend.pos
    if (pos === 'r' || pos === 'tr' || pos === 'l') {
      const x = pos === 'l' ? 8 : w - lw - 4
      const total = legendItems.length * lh
      legendItems.forEach((it, i) => {
        const y = plot.y + (plot.h - total) / 2 + i * lh
        g.appendChild(svgEl('rect', { x, y: y + lh / 2 - fontSize * 0.35, width: fontSize * 0.7, height: fontSize * 0.7, fill: it.color }))
        g.appendChild(text(it.name, x + fontSize, y + lh / 2 + fontSize * 0.35))
      })
      plot = pos === 'l' ? { ...plot, x: plot.x + lw, w: plot.w - lw } : { ...plot, w: plot.w - lw - 4 }
    } else {
      const y = pos === 't' ? plot.y : h - lh - 2
      let x = 8
      const widths = legendItems.map((it) => fontSize * 1.4 + it.name.length * fontSize * 0.58)
      const totalW = widths.reduce((a, b) => a + b, 0)
      x = Math.max(8, (w - totalW) / 2)
      legendItems.forEach((it, i) => {
        g.appendChild(svgEl('rect', { x, y: y + lh / 2 - fontSize * 0.35, width: fontSize * 0.7, height: fontSize * 0.7, fill: it.color }))
        g.appendChild(text(it.name, x + fontSize, y + lh / 2 + fontSize * 0.35))
        x += widths[i]
      })
      plot = pos === 't' ? { ...plot, y: plot.y + lh, h: plot.h - lh } : { ...plot, h: plot.h - lh - 4 }
    }
    svg.appendChild(g)
  }
  if (chart.plotFill.type !== 'none') svg.appendChild(svgEl('rect', { x: plot.x, y: plot.y, width: plot.w, height: plot.h, fill: svgPaint(chart.plotFill, defs, plot.w, plot.h).paint }))

  const body = svgEl('g', { 'font-family': font, 'font-size': fontSize })
  svg.appendChild(body)
  if (isPie(chart)) drawPie(chart, body, plot)
  else if (chart.type === 'scatter' || chart.type === 'bubble') drawXY(chart, body, plot)
  else if (chart.type === 'radar') drawRadar(chart, body, plot)
  else if (chart.type !== 'unsupported') drawCategory(chart, body, plot)
  holder.appendChild(svg)
  return holder
}

const isPie = (c: ChartModel) => c.type === 'pie' || c.type === 'doughnut'

function text(s: string, x: number, y: number, anchor: 'start' | 'middle' | 'end' = 'start', fill?: string) {
  const t = svgEl('text', { x, y, 'text-anchor': anchor, fill })
  t.textContent = s
  return t
}

function niceScale(min: number, max: number, ticks = 5) {
  if (min === max) {
    max = min + 1
    min = Math.min(0, min)
  }
  const span = max - min
  const raw = span / ticks
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  return { min: Math.floor(min / step) * step, max: Math.ceil(max / step) * step, step }
}

function format(v: number, fmt?: string) {
  if (fmt?.includes('%')) return `${+(v * 100).toFixed(1)}%`
  if (Math.abs(v) >= 1000) return v.toLocaleString()
  return String(+v.toFixed(2))
}

function drawCategory(chart: ChartModel, g: SVGGElement, plot: { x: number; y: number; w: number; h: number }) {
  const n = Math.max(chart.categories.length, ...chart.series.map((s) => s.values.length))
  if (!n) return
  const stacked = chart.grouping === 'stacked' || chart.grouping === 'percentStacked'
  const percent = chart.grouping === 'percentStacked'
  const totals = Array.from({ length: n }, (_, i) => chart.series.reduce((a, s) => a + Math.abs(s.values[i] ?? 0), 0))
  let lo = 0
  let hi = 0
  for (let i = 0; i < n; i++) {
    if (stacked) {
      let pos = 0
      let neg = 0
      for (const s of chart.series) {
        const v = percent ? (s.values[i] ?? 0) / (totals[i] || 1) : s.values[i] ?? 0
        if (v >= 0) pos += v
        else neg += v
      }
      hi = Math.max(hi, pos)
      lo = Math.min(lo, neg)
    } else
      for (const s of chart.series) {
        const v = s.values[i]
        if (v !== null && v !== undefined) {
          hi = Math.max(hi, v)
          lo = Math.min(lo, v)
        }
      }
  }
  const scale = niceScale(chart.valueAxis.min ?? lo, chart.valueAxis.max ?? hi)
  const horizontal = chart.type === 'bar' && chart.barDir === 'bar'
  const labelW = chart.valueAxis.visible ? chart.valueAxis.fontSize * 3.2 : 4
  const labelH = chart.categoryAxis.visible ? chart.categoryAxis.fontSize * 1.8 : 4
  const area = horizontal
    ? { x: plot.x + Math.min(plot.w * 0.3, chart.categoryAxis.fontSize * 6), y: plot.y, w: plot.w - Math.min(plot.w * 0.3, chart.categoryAxis.fontSize * 6), h: plot.h - labelH }
    : { x: plot.x + labelW, y: plot.y, w: plot.w - labelW, h: plot.h - labelH }
  const valToPos = (v: number) =>
    horizontal ? area.x + ((v - scale.min) / (scale.max - scale.min)) * area.w : area.y + area.h - ((v - scale.min) / (scale.max - scale.min)) * area.h
  // gridlines and value labels
  for (let v = scale.min; v <= scale.max + scale.step / 2; v += scale.step) {
    const p = valToPos(v)
    if (chart.valueAxis.gridlines)
      g.appendChild(horizontal ? svgEl('line', { x1: p, y1: area.y, x2: p, y2: area.y + area.h, stroke: '#d9d9d9', 'stroke-width': 0.75 }) : svgEl('line', { x1: area.x, y1: p, x2: area.x + area.w, y2: p, stroke: '#d9d9d9', 'stroke-width': 0.75 }))
    if (chart.valueAxis.visible) {
      const label = format(percent ? v : v, percent ? '0%' : chart.valueAxis.numFmt)
      g.appendChild(horizontal ? text(label, p, area.y + area.h + chart.valueAxis.fontSize * 1.3, 'middle', chart.valueAxis.color) : text(label, area.x - 4, p + chart.valueAxis.fontSize * 0.35, 'end', chart.valueAxis.color))
    }
  }
  const band = (horizontal ? area.h : area.w) / n
  if (chart.categoryAxis.visible)
    chart.categories.forEach((c, i) => {
      const mid = (horizontal ? area.y : area.x) + band * (i + 0.5)
      g.appendChild(horizontal ? text(c, area.x - 4, mid + chart.categoryAxis.fontSize * 0.35, 'end', chart.categoryAxis.color) : text(c, mid, area.y + area.h + chart.categoryAxis.fontSize * 1.3, 'middle', chart.categoryAxis.color))
    })
  const zero = valToPos(Math.max(scale.min, Math.min(scale.max, 0)))
  g.appendChild(horizontal ? svgEl('line', { x1: zero, y1: area.y, x2: zero, y2: area.y + area.h, stroke: '#bfbfbf' }) : svgEl('line', { x1: area.x, y1: zero, x2: area.x + area.w, y2: zero, stroke: '#bfbfbf' }))

  if (chart.type === 'bar') {
    const groupW = band / (1 + chart.gapWidth)
    const count = stacked ? 1 : chart.series.length
    const barW = count > 1 ? groupW / (count - (count - 1) * chart.overlap) : groupW
    const posStack = new Array(n).fill(0)
    const negStack = new Array(n).fill(0)
    chart.series.forEach((s, si) => {
      s.values.forEach((raw, i) => {
        if (raw === null) return
        const v = percent ? raw / (totals[i] || 1) : raw
        let from = 0
        if (stacked) {
          from = v >= 0 ? posStack[i] : negStack[i]
          if (v >= 0) posStack[i] += v
          else negStack[i] += v
        }
        const a = valToPos(from)
        const b = valToPos(from + v)
        const offset = (horizontal ? area.y : area.x) + band * i + (band - groupW) / 2 + (stacked ? 0 : si * barW * (1 - chart.overlap))
        const color = s.pointColors?.[i] ?? s.color
        const rect = horizontal
          ? svgEl('rect', { x: Math.min(a, b), y: offset, width: Math.abs(b - a), height: barW, fill: color })
          : svgEl('rect', { x: offset, y: Math.min(a, b), width: barW, height: Math.abs(b - a), fill: color })
        g.appendChild(rect)
        if (s.labels && chart.dataLabels.showValue)
          g.appendChild(horizontal ? text(format(raw), Math.max(a, b) + 3, offset + barW / 2 + 3, 'start', chart.dataLabels.color) : text(format(raw), offset + barW / 2, Math.min(a, b) - 3, 'middle', chart.dataLabels.color))
      })
    })
  } else {
    // line / area
    const stack = new Array(n).fill(0)
    const ordered = chart.type === 'area' && !stacked ? [...chart.series].reverse() : chart.series
    ordered.forEach((s) => {
      const pts: [number, number][] = []
      s.values.forEach((raw, i) => {
        if (raw === null) return
        let v = percent ? raw / (totals[i] || 1) : raw
        if (stacked) {
          stack[i] += v
          v = stack[i]
        }
        pts.push([area.x + band * (i + 0.5), valToPos(v)])
      })
      if (!pts.length) return
      const d = chart.smooth ? smoothPath(pts) : pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('')
      if (chart.type === 'area') {
        g.appendChild(svgEl('path', { d: `${d}L${pts[pts.length - 1][0]} ${zero}L${pts[0][0]} ${zero}Z`, fill: s.color, 'fill-opacity': 0.85 }))
      } else {
        g.appendChild(svgEl('path', { d, fill: 'none', stroke: s.line?.fill.type === 'solid' ? s.line.fill.color : s.color, 'stroke-width': s.line?.width ?? 2.25, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }))
        if (s.marker) for (const [x, y] of pts) g.appendChild(svgEl('circle', { cx: x, cy: y, r: s.marker.size / 2 + 0.5, fill: s.marker.color }))
      }
    })
  }
}

function smoothPath(pts: [number, number][]) {
  if (pts.length < 3) return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('')
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`
  }
  return d
}

function drawPie(chart: ChartModel, g: SVGGElement, plot: { x: number; y: number; w: number; h: number }) {
  const s = chart.series[0]
  if (!s) return
  const vals = s.values.map((v) => Math.max(0, v ?? 0))
  const total = vals.reduce((a, b) => a + b, 0) || 1
  const cx = plot.x + plot.w / 2
  const cy = plot.y + plot.h / 2
  const r = Math.min(plot.w, plot.h) / 2 - 4
  const inner = chart.type === 'doughnut' ? r * chart.holeSize : 0
  let a0 = ((chart.firstSliceAngle - 90) * Math.PI) / 180
  vals.forEach((v, i) => {
    const a1 = a0 + (v / total) * Math.PI * 2
    const large = a1 - a0 > Math.PI ? 1 : 0
    const p = (a: number, rr: number) => `${cx + Math.cos(a) * rr} ${cy + Math.sin(a) * rr}`
    const d =
      inner > 0
        ? `M${p(a0, r)}A${r} ${r} 0 ${large} 1 ${p(a1, r)}L${p(a1, inner)}A${inner} ${inner} 0 ${large} 0 ${p(a0, inner)}Z`
        : v >= total
          ? `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`
          : `M${cx} ${cy}L${p(a0, r)}A${r} ${r} 0 ${large} 1 ${p(a1, r)}Z`
    g.appendChild(svgEl('path', { d, fill: s.pointColors?.[i] ?? s.color, stroke: '#fff', 'stroke-width': 1 }))
    if (s.labels && v > 0) {
      const mid = (a0 + a1) / 2
      const lr = inner > 0 ? (r + inner) / 2 : r * 0.65
      const parts: string[] = []
      if (chart.dataLabels.showCategory) parts.push(chart.categories[i] ?? '')
      if (chart.dataLabels.showValue) parts.push(format(v))
      if (chart.dataLabels.showPercent) parts.push(`${Math.round((v / total) * 100)}%`)
      g.appendChild(text(parts.join(' '), cx + Math.cos(mid) * lr, cy + Math.sin(mid) * lr + 4, 'middle', '#fff'))
    }
    a0 = a1
  })
}

function drawXY(chart: ChartModel, g: SVGGElement, plot: { x: number; y: number; w: number; h: number }) {
  const xs = chart.series.flatMap((s) => (s.xValues ?? s.values.map((_, i) => i + 1)).filter((v): v is number => v !== null))
  const ys = chart.series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  if (!xs.length || !ys.length) return
  const sx = niceScale(Math.min(...xs), Math.max(...xs))
  const sy = niceScale(chart.valueAxis.min ?? Math.min(0, ...ys), chart.valueAxis.max ?? Math.max(...ys))
  const fsz = chart.valueAxis.fontSize
  const area = { x: plot.x + fsz * 3, y: plot.y, w: plot.w - fsz * 3, h: plot.h - fsz * 1.8 }
  const X = (v: number) => area.x + ((v - sx.min) / (sx.max - sx.min)) * area.w
  const Y = (v: number) => area.y + area.h - ((v - sy.min) / (sy.max - sy.min)) * area.h
  for (let v = sy.min; v <= sy.max + sy.step / 2; v += sy.step) {
    if (chart.valueAxis.gridlines) g.appendChild(svgEl('line', { x1: area.x, y1: Y(v), x2: area.x + area.w, y2: Y(v), stroke: '#d9d9d9', 'stroke-width': 0.75 }))
    g.appendChild(text(format(v), area.x - 4, Y(v) + fsz * 0.35, 'end', chart.valueAxis.color))
  }
  for (let v = sx.min; v <= sx.max + sx.step / 2; v += sx.step) g.appendChild(text(format(v), X(v), area.y + area.h + fsz * 1.3, 'middle', chart.categoryAxis.color))
  const maxBubble = Math.max(1, ...chart.series.flatMap((s) => (s.bubbleSizes ?? []).map((b) => b ?? 0)))
  for (const s of chart.series) {
    const pts = s.values.map((y, i) => [s.xValues?.[i] ?? i + 1, y] as const).filter(([x, y]) => x !== null && y !== null) as [number, number][]
    if (chart.type === 'bubble') {
      pts.forEach(([x, y], i) => g.appendChild(svgEl('circle', { cx: X(x), cy: Y(y), r: 4 + ((s.bubbleSizes?.[i] ?? 0) / maxBubble) * Math.min(area.w, area.h) * 0.08, fill: s.color, 'fill-opacity': 0.75 })))
      continue
    }
    if (s.line && s.line.fill.type !== 'none')
      g.appendChild(svgEl('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0])} ${Y(p[1])}`).join(''), fill: 'none', stroke: s.color, 'stroke-width': s.line.width }))
    for (const [x, y] of pts) g.appendChild(svgEl('circle', { cx: X(x), cy: Y(y), r: (s.marker?.size ?? 5) / 2 + 0.5, fill: s.marker?.color ?? s.color }))
  }
}

function drawRadar(chart: ChartModel, g: SVGGElement, plot: { x: number; y: number; w: number; h: number }) {
  const n = chart.categories.length
  if (n < 3) return
  const cx = plot.x + plot.w / 2
  const cy = plot.y + plot.h / 2
  const r = Math.min(plot.w, plot.h) / 2 - chart.categoryAxis.fontSize * 2
  const max = niceScale(0, Math.max(...chart.series.flatMap((s) => s.values.map((v) => v ?? 0)))).max
  const pt = (i: number, f: number) => [cx + Math.sin((i / n) * Math.PI * 2) * r * f, cy - Math.cos((i / n) * Math.PI * 2) * r * f]
  for (let k = 1; k <= 4; k++) g.appendChild(svgEl('polygon', { points: Array.from({ length: n }, (_, i) => pt(i, k / 4).join(',')).join(' '), fill: 'none', stroke: '#d9d9d9' }))
  chart.categories.forEach((c, i) => {
    const [x, y] = pt(i, 1.12)
    g.appendChild(text(c, x, y, 'middle', chart.categoryAxis.color))
  })
  for (const s of chart.series)
    g.appendChild(svgEl('polygon', { points: s.values.map((v, i) => pt(i, (v ?? 0) / max).join(',')).join(' '), fill: 'none', stroke: s.color, 'stroke-width': 2 }))
}
