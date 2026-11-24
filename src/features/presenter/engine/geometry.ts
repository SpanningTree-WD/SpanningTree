import presetShapeDefinitions from 'modern-openxml/presetShapeDefinitions'

import type { GeoPath, Geometry, Rect } from './model'
import { parseXml, child, children, type XNode } from './xml'

/**
 * DrawingML geometry: evaluates shape guides (ECMA-376 §20.1.9) for preset and
 * custom geometries and turns their paths into SVG path data.
 * Preset definitions come from the ECMA-376 presetShapeDefinitions.xml.
 */

let presets: Map<string, XNode> | undefined

function presetMap(): Map<string, XNode> {
  if (!presets) {
    presets = new Map()
    const root = parseXml(presetShapeDefinitions)
    for (const def of root.c) presets.set(def.n, def)
  }
  return presets
}

export function hasPreset(name: string) {
  return presetMap().has(name)
}

const ANGLE = 60000 // DrawingML angles are in 60000ths of a degree
const DEG = Math.PI / 180

function builtins(w: number, h: number): Record<string, number> {
  const ss = Math.min(w, h)
  const ls = Math.max(w, h)
  const v: Record<string, number> = {
    w, h, l: 0, t: 0, r: w, b: h, hc: w / 2, vc: h / 2, ss, ls,
    cd2: 10800000, cd4: 5400000, cd8: 2700000, '3cd4': 16200000, '3cd8': 8100000, '5cd8': 13500000, '7cd8': 18900000,
  }
  for (const n of [2, 3, 4, 5, 6, 8, 10, 12, 16, 24, 32, 64]) {
    v[`wd${n}`] = w / n
    v[`hd${n}`] = h / n
    v[`ssd${n}`] = ss / n
  }
  v['3wd4'] = (3 * w) / 4
  v['3hd4'] = (3 * h) / 4
  v['3wd8'] = (3 * w) / 8
  v['3hd8'] = (3 * h) / 8
  v['5wd8'] = (5 * w) / 8
  v['5hd8'] = (5 * h) / 8
  v['7wd8'] = (7 * w) / 8
  v['7hd8'] = (7 * h) / 8
  return v
}

function evalFormula(fmla: string, vars: Record<string, number>): number {
  const parts = fmla.trim().split(/\s+/)
  const op = parts[0]
  const arg = (i: number) => {
    const s = parts[i]
    if (s === undefined) return 0
    if (s in vars) return vars[s]
    const n = Number(s)
    return Number.isFinite(n) ? n : 0
  }
  const x = arg(1)
  const y = arg(2)
  const z = arg(3)
  switch (op) {
    case 'val': return x
    case '*/': return z === 0 ? 0 : (x * y) / z
    case '+-': return x + y - z
    case '+/': return z === 0 ? 0 : (x + y) / z
    case '?:': return x > 0 ? y : z
    case 'abs': return Math.abs(x)
    case 'at2': return Math.atan2(y, x) / DEG * ANGLE
    case 'cat2': return x * Math.cos(Math.atan2(z, y))
    case 'cos': return x * Math.cos((y / ANGLE) * DEG)
    case 'max': return Math.max(x, y)
    case 'min': return Math.min(x, y)
    case 'mod': return Math.sqrt(x * x + y * y + z * z)
    case 'pin': return y < x ? x : y > z ? z : y
    case 'sat2': return x * Math.sin(Math.atan2(z, y))
    case 'sin': return x * Math.sin((y / ANGLE) * DEG)
    case 'sqrt': return Math.sqrt(Math.max(0, x))
    case 'tan': return x * Math.tan((y / ANGLE) * DEG)
    default: return 0
  }
}

function evalGuides(list: XNode | undefined, vars: Record<string, number>) {
  for (const gd of children(list, 'a:gd')) {
    const name = gd.a.name
    if (name) vars[name] = evalFormula(gd.a.fmla ?? 'val 0', vars)
  }
}

const fmt = (n: number) => (Math.abs(n) < 1e-6 ? '0' : String(+n.toFixed(3)))

/**
 * Builds geometry for a shape of size w × h (pt).
 * @param def `a:prstGeom` or `a:custGeom` element
 */
export function buildGeometry(def: XNode | undefined, w: number, h: number): Geometry | undefined {
  if (!def) return undefined
  let source: XNode | undefined
  let preset: string | undefined
  let overrides: XNode | undefined
  if (def.n === 'a:prstGeom') {
    preset = def.a.prst ?? 'rect'
    source = presetMap().get(preset)
    overrides = child(def, 'a:avLst')
    if (!source) source = presetMap().get('rect')
  } else if (def.n === 'a:custGeom') {
    source = def
  }
  if (!source) return undefined

  // Guides are evaluated in EMU like PowerPoint does, then converted to pt.
  const E = 12700
  const wE = w * E
  const hE = h * E
  const vars = builtins(wE, hE)
  evalGuides(child(source, 'a:avLst'), vars)
  evalGuides(overrides, vars)
  evalGuides(child(source, 'a:gdLst'), vars)

  const value = (s: string | undefined) => {
    if (s === undefined) return 0
    if (s in vars) return vars[s]
    const n = Number(s)
    return Number.isFinite(n) ? n : 0
  }

  const paths: GeoPath[] = []
  for (const p of children(child(source, 'a:pathLst'), 'a:path')) {
    const pw = Number(p.a.w ?? 0)
    const ph = Number(p.a.h ?? 0)
    // a path with its own w/h uses that coordinate space for all its values
    const sx = (pw > 0 ? wE / pw : 1) / E
    const sy = (ph > 0 ? hE / ph : 1) / E
    const px = (s: string | undefined) => value(s) * sx
    const py = (s: string | undefined) => value(s) * sy
    const d: string[] = []
    let cx = 0
    let cy = 0
    let startX = 0
    let startY = 0
    for (const cmd of p.c) {
      switch (cmd.n) {
        case 'a:moveTo': {
          const pt = child(cmd, 'a:pt')
          cx = px(pt?.a.x)
          cy = py(pt?.a.y)
          startX = cx
          startY = cy
          d.push(`M${fmt(cx)} ${fmt(cy)}`)
          break
        }
        case 'a:lnTo': {
          const pt = child(cmd, 'a:pt')
          cx = px(pt?.a.x)
          cy = py(pt?.a.y)
          d.push(`L${fmt(cx)} ${fmt(cy)}`)
          break
        }
        case 'a:quadBezTo': {
          const pts = children(cmd, 'a:pt')
          const c = pts.map((pt) => [px(pt.a.x), py(pt.a.y)])
          if (c.length >= 2) {
            d.push(`Q${fmt(c[0][0])} ${fmt(c[0][1])} ${fmt(c[1][0])} ${fmt(c[1][1])}`)
            ;[cx, cy] = c[1]
          }
          break
        }
        case 'a:cubicBezTo': {
          const pts = children(cmd, 'a:pt')
          const c = pts.map((pt) => [px(pt.a.x), py(pt.a.y)])
          if (c.length >= 3) {
            d.push(`C${fmt(c[0][0])} ${fmt(c[0][1])} ${fmt(c[1][0])} ${fmt(c[1][1])} ${fmt(c[2][0])} ${fmt(c[2][1])}`)
            ;[cx, cy] = c[2]
          }
          break
        }
        case 'a:arcTo': {
          const wR = Math.abs(value(cmd.a.wR) * sx)
          const hR = Math.abs(value(cmd.a.hR) * sy)
          const st = value(cmd.a.stAng) / ANGLE
          const sw = value(cmd.a.swAng) / ANGLE
          const arc = arcTo(cx, cy, wR, hR, st, sw)
          d.push(arc.d)
          cx = arc.x
          cy = arc.y
          break
        }
        case 'a:close':
          d.push('Z')
          cx = startX
          cy = startY
          break
        default:
          break
      }
    }
    paths.push({
      d: d.join(''),
      fill: (p.a.fill as GeoPath['fill']) ?? 'norm',
      stroke: p.a.stroke !== '0' && p.a.stroke !== 'false',
    })
  }

  const rectNode = child(source, 'a:rect')
  const textRect: Rect = rectNode
    ? { l: value(rectNode.a.l) / E, t: value(rectNode.a.t) / E, r: value(rectNode.a.r) / E, b: value(rectNode.a.b) / E }
    : { l: 0, t: 0, r: w, b: h }
  return { paths, textRect, preset }
}

/** Converts a visual angle on an ellipse to the parametric angle. */
function param(angleDeg: number, wR: number, hR: number) {
  const a = angleDeg * DEG
  if (wR === 0 || hR === 0) return a
  return Math.atan2(wR * Math.sin(a), hR * Math.cos(a))
}

function arcTo(x: number, y: number, wR: number, hR: number, stDeg: number, swDeg: number) {
  if (wR === 0 || hR === 0 || swDeg === 0) return { d: '', x, y }
  const t0 = param(stDeg, wR, hR)
  const cx = x - wR * Math.cos(t0)
  const cy = y - hR * Math.sin(t0)
  const segments: string[] = []
  // split large sweeps so SVG arc flags stay unambiguous
  let remaining = swDeg
  let cur = stDeg
  let ex = x
  let ey = y
  while (Math.abs(remaining) > 1e-9) {
    const step = Math.abs(remaining) > 180 ? Math.sign(remaining) * 180 : remaining
    const t1 = param(cur + step, wR, hR)
    ex = cx + wR * Math.cos(t1)
    ey = cy + hR * Math.sin(t1)
    const large = Math.abs(step) > 180 ? 1 : 0
    const sweep = step > 0 ? 1 : 0
    segments.push(`A${fmt(wR)} ${fmt(hR)} 0 ${large} ${sweep} ${fmt(ex)} ${fmt(ey)}`)
    cur += step
    remaining -= step
  }
  return { d: segments.join(''), x: ex, y: ey }
}
