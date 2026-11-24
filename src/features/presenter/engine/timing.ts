import { colorChild, css, resolveColor } from './color'
import type { AnimBehavior, AnimEffect, AnimStep, AnimTarget, InteractiveSequence, SlideTiming, Transition } from './model'
import { child, children, type XNode } from './xml'

/**
 * Parses PowerPoint's timing tree (p:timing). PowerPoint stores the full
 * behavior of every animation (set/anim/animEffect/animMotion/…), so the
 * engine interprets those behaviors instead of re-implementing presets.
 */

interface CTn {
  begin: number // ms, relative to parent
  indefinite: boolean
  onBegin: boolean
  clickTarget?: string
  dur: number // ms (Infinity when indefinite)
  accel: number
  decel: number
  autoRev: boolean
  repeat: number
  presetClass?: string
  presetId?: number
  nodeType?: string
  tmFilter?: string
}

function readCTn(cTn: XNode | undefined): CTn {
  const a = cTn?.a ?? {}
  let begin = 0
  let indefinite = false
  let onBegin = false
  let clickTarget: string | undefined
  for (const cond of children(child(cTn, 'p:stCondLst'), 'p:cond')) {
    const d = cond.a.delay
    if (cond.a.evt === 'onBegin') onBegin = true
    if (cond.a.evt === 'onClick') clickTarget = child(child(cond, 'p:tgtEl'), 'p:spTgt')?.a.spid
    if (d === 'indefinite') indefinite = true
    else if (d !== undefined && cond.a.evt === undefined) begin = Number(d) || 0
    else if (d !== undefined && cond.a.evt === 'onBegin') begin = Number(d) || 0
  }
  const repeatRaw = a.repeatCount
  return {
    begin,
    indefinite: indefinite && !onBegin,
    onBegin,
    clickTarget,
    dur: a.dur === 'indefinite' ? Infinity : Number(a.dur ?? 0),
    accel: Number(a.accel ?? 0) / 100000,
    decel: Number(a.decel ?? 0) / 100000,
    autoRev: a.autoRev === '1',
    repeat: repeatRaw === 'indefinite' ? Infinity : repeatRaw ? Number(repeatRaw) / 1000 : 1,
    presetClass: a.presetClass,
    presetId: a.presetID !== undefined ? Number(a.presetID) : undefined,
    nodeType: a.nodeType,
    tmFilter: a.tmFilter,
  }
}

function target(cBhvr: XNode | undefined, prefix: string): AnimTarget | undefined {
  const tgt = child(cBhvr, 'p:tgtEl')
  const sp = child(tgt, 'p:spTgt')
  if (!sp?.a.spid) return undefined
  const t: AnimTarget = { shapeId: prefix + sp.a.spid }
  const pRg = child(child(sp, 'p:txEl'), 'p:pRg')
  if (pRg) t.paragraphs = [Number(pRg.a.st ?? 0), Number(pRg.a.end ?? 0)]
  if (child(sp, 'p:bg')) t.background = true
  return t
}

function value(node: XNode | undefined): string | undefined {
  if (!node) return undefined
  const v = node.c[0]
  if (!v) return undefined
  if (v.n === 'p:strVal' || v.n === 'p:fltVal' || v.n === 'p:intVal') return v.a.val
  if (v.n === 'p:boolVal') return v.a.val === '1' || v.a.val === 'true' ? 'true' : 'false'
  if (v.n === 'p:clrVal') return colorString(v)
  return undefined
}

function colorString(clrVal: XNode | undefined): string | undefined {
  const c = colorChild(clrVal)
  if (!c) return undefined
  // scheme colors inside animations are rare; resolve with an empty theme (falls back to black)
  const rgba = resolveColor(c, { scheme: {}, map: {} })
  return rgba ? css(rgba) : undefined
}

const attrNames = (cBhvr: XNode | undefined) =>
  children(child(cBhvr, 'p:attrNameLst'), 'p:attrName').map((n) => n.t.trim())

/** Applies a cTn time filter ("0,0; .5,1; 1,0") to a progress value. */
export function timeFilter(filter: string | undefined): ((p: number) => number) | undefined {
  if (!filter) return undefined
  const pts = filter
    .split(';')
    .map((s) => s.split(',').map((x) => Number(x.trim())))
    .filter((p) => p.length === 2 && p.every(Number.isFinite))
  if (pts.length < 2) return undefined
  return (p: number) => {
    for (let i = 1; i < pts.length; i++) {
      const [t0, v0] = pts[i - 1]
      const [t1, v1] = pts[i]
      if (p <= t1) return t1 === t0 ? v1 : v0 + ((p - t0) / (t1 - t0)) * (v1 - v0)
    }
    return pts[pts.length - 1][1]
  }
}

interface Ctx {
  prefix: string
  /** absolute begin of the containing node, ms */
  base: number
}

function parseBehavior(node: XNode, ctx: Ctx): AnimBehavior | undefined {
  const cBhvr = child(node, 'p:cBhvr')
  const t = readCTn(child(cBhvr, 'p:cTn'))
  const tgt = target(cBhvr, ctx.prefix)
  if (!tgt) return undefined
  const timing = {
    begin: ctx.base + t.begin,
    dur: Number.isFinite(t.dur) ? t.dur : 0,
    accel: t.accel,
    decel: t.decel,
    autoRev: t.autoRev,
    repeat: Number.isFinite(t.repeat) ? t.repeat : 1000,
  }
  const filter = t.tmFilter
  switch (node.n) {
    case 'p:set':
      return { type: 'set', target: tgt, attr: attrNames(cBhvr)[0] ?? '', to: value(child(node, 'p:to')) ?? '', begin: timing.begin, dur: timing.dur }
    case 'p:anim': {
      const keys = children(child(node, 'p:tavLst'), 'p:tav').map((tav) => ({
        t: tav.a.tm === undefined ? 0 : Number(tav.a.tm) / 100000,
        v: value(child(tav, 'p:val')) ?? '',
        fmla: tav.a.fmla,
      }))
      return {
        type: 'anim',
        target: tgt,
        attr: attrNames(cBhvr)[0] ?? '',
        keys,
        from: node.a.from,
        to: node.a.to,
        by: node.a.by,
        calcmode: (node.a.calcmode as 'lin') ?? 'lin',
        valueType: (node.a.valueType as 'num') ?? 'num',
        additive: (child(cBhvr, 'p:additive')?.t ?? cBhvr?.a.additive) === 'sum',
        ...timing,
        ...(filter ? { tmFilter: filter } : {}),
      } as AnimBehavior
    }
    case 'p:animEffect':
      return {
        type: 'effect',
        target: tgt,
        transition: (node.a.transition as 'in' | 'out' | 'none') ?? 'in',
        filter: node.a.filter ?? 'fade',
        ...timing,
        ...(filter ? { tmFilter: filter } : {}),
      } as AnimBehavior
    case 'p:animMotion':
      return {
        type: 'motion',
        target: tgt,
        path: node.a.path ?? 'M 0 0 E',
        origin: (node.a.origin as 'layout') ?? 'layout',
        pathEditMode: node.a.pathEditMode ?? 'relative',
        relative: node.a.pathEditMode !== 'fixed',
        ...timing,
      }
    case 'p:animRot':
      return {
        type: 'rotate',
        target: tgt,
        by: Number(node.a.by ?? 0) / 60000,
        from: node.a.from !== undefined ? Number(node.a.from) / 60000 : undefined,
        to: node.a.to !== undefined ? Number(node.a.to) / 60000 : undefined,
        ...timing,
      }
    case 'p:animScale': {
      const pair = (n: XNode | undefined): [number, number] | undefined =>
        n ? [Number(n.a.x ?? 100000) / 100000, Number(n.a.y ?? 100000) / 100000] : undefined
      return {
        type: 'scale',
        target: tgt,
        by: pair(child(node, 'p:by')),
        from: pair(child(node, 'p:from')),
        to: pair(child(node, 'p:to')),
        ...timing,
        ...(filter ? { tmFilter: filter } : {}),
      } as AnimBehavior
    }
    case 'p:animClr': {
      const by = child(node, 'p:by')
      const hsl = child(by, 'p:hsl')
      const rgb = child(by, 'p:rgb')
      return {
        type: 'color',
        target: tgt,
        attr: attrNames(cBhvr)[0] ?? 'style.color',
        from: colorString(child(node, 'p:from')),
        to: colorString(child(node, 'p:to')),
        by: hsl
          ? { space: 'hsl', h: Number(hsl.a.h ?? 0) / 60000, s: Number(hsl.a.s ?? 0) / 100000, l: Number(hsl.a.l ?? 0) / 100000 }
          : rgb
            ? { space: 'rgb', r: Number(rgb.a.r ?? 0) / 100000, g: Number(rgb.a.g ?? 0) / 100000, b: Number(rgb.a.b ?? 0) / 100000 }
            : undefined,
        ...timing,
      }
    }
    case 'p:cmd': {
      const cmd = node.a.cmd ?? ''
      const command = cmd.startsWith('playFrom') ? 'play' : cmd === 'pause' ? 'pause' : cmd === 'stop' ? 'stop' : 'togglePause'
      return { type: 'media', target: tgt, command, begin: timing.begin }
    }
    default:
      return undefined
  }
}

const BEHAVIORS = new Set(['p:set', 'p:anim', 'p:animEffect', 'p:animMotion', 'p:animRot', 'p:animScale', 'p:animClr', 'p:cmd'])

/** Collects behaviors below an effect node, accumulating nested start offsets. */
function collect(node: XNode, base: number, prefix: string, out: AnimBehavior[]) {
  for (const c of node.c) {
    if (BEHAVIORS.has(c.n)) {
      const b = parseBehavior(c, { prefix, base })
      if (b) out.push(b)
    } else if (c.n === 'p:par' || c.n === 'p:seq') {
      const t = readCTn(child(c, 'p:cTn'))
      collect(child(child(c, 'p:cTn'), 'p:childTnLst') ?? c, base + t.begin, prefix, out)
    } else if (c.n === 'p:childTnLst') {
      collect(c, base, prefix, out)
    }
  }
}

function behaviorEnd(b: AnimBehavior): number {
  if (b.type === 'media') return b.begin
  if (b.type === 'set') return b.begin + b.dur
  return b.begin + b.dur * (b.autoRev ? 2 : 1) * (b.repeat > 100 ? 1 : b.repeat)
}

function targetsOf(behaviors: AnimBehavior[]): AnimTarget[] {
  const seen = new Map<string, AnimTarget>()
  for (const b of behaviors) seen.set(keyOf(b.target), b.target)
  return [...seen.values()]
}

export const keyOf = (t: AnimTarget) => `${t.shapeId}|${t.paragraphs ? t.paragraphs.join('-') : ''}|${t.background ? 'bg' : ''}`

/** Parses one click group (top-level par of a sequence) into a step. */
function parseStep(par: XNode, prefix: string): AnimStep {
  const groupTn = readCTn(child(par, 'p:cTn'))
  const effects: AnimEffect[] = []
  const walkEffects = (node: XNode, base: number) => {
    for (const c of child(child(node, 'p:cTn'), 'p:childTnLst')?.c ?? []) {
      if (c.n !== 'p:par' && c.n !== 'p:seq') continue
      const cTn = child(c, 'p:cTn')
      const t = readCTn(cTn)
      const begin = base + t.begin
      if (t.presetClass !== undefined || t.nodeType?.endsWith('Effect')) {
        const behaviors: AnimBehavior[] = []
        collect(child(cTn, 'p:childTnLst') ?? c, 0, prefix, behaviors)
        // effect-level repeat/autoReverse wraps all behaviors
        const end = behaviors.reduce((m, b) => Math.max(m, behaviorEnd(b)), 0)
        const reps = Number.isFinite(t.repeat) ? t.repeat : 1
        effects.push({
          presetClass: (t.presetClass as AnimEffect['presetClass']) ?? 'unknown',
          presetId: t.presetId ?? 0,
          begin,
          dur: end * reps * (t.autoRev ? 2 : 1),
          behaviors,
          targets: targetsOf(behaviors),
        })
      } else walkEffects(c, begin)
    }
  }
  walkEffects(par, 0)
  const duration = effects.reduce((m, e) => Math.max(m, e.begin + e.dur), 0)
  return { auto: !groupTn.indefinite, delay: groupTn.begin, effects, duration }
}

export function parseTiming(timing: XNode | undefined, prefix = ''): SlideTiming {
  const result: SlideTiming = { steps: [], interactive: [], initiallyHidden: [] }
  if (!timing) return result
  const root = child(child(timing, 'p:tnLst'), 'p:par')
  const rootChildren = child(child(root, 'p:cTn'), 'p:childTnLst')
  for (const seq of children(rootChildren, 'p:seq')) {
    const seqTn = child(seq, 'p:cTn')
    const info = readCTn(seqTn)
    const pars = children(child(seqTn, 'p:childTnLst'), 'p:par')
    const steps = pars.map((p) => parseStep(p, prefix)).filter((s) => s.effects.length > 0)
    if (info.nodeType === 'mainSeq') result.steps.push(...steps)
    else if (info.nodeType === 'interactiveSeq' && info.clickTarget) {
      const seqResult: InteractiveSequence = { triggerShapeId: prefix + info.clickTarget, steps }
      result.interactive.push(seqResult)
    }
  }
  // targets whose first effect is an entrance start hidden
  const seen = new Set<string>()
  const visit = (steps: AnimStep[]) => {
    for (const s of steps)
      for (const e of [...s.effects].sort((a, b) => a.begin - b.begin))
        for (const t of e.targets) {
          const k = keyOf(t)
          if (seen.has(k)) continue
          seen.add(k)
          if (e.presetClass === 'entr' || isEntranceByBehavior(e, t)) result.initiallyHidden.push(t)
        }
  }
  visit(result.steps)
  for (const seq of result.interactive) visit(seq.steps)
  return result
}

function isEntranceByBehavior(e: AnimEffect, t: AnimTarget) {
  // custom effects without a preset class: a visibility `set` to visible means entrance
  if (e.presetClass !== 'unknown') return false
  return e.behaviors.some((b) => b.type === 'set' && b.attr === 'style.visibility' && b.to === 'visible' && keyOf(b.target) === keyOf(t))
}

// ---------- transitions ----------

const SPEED: Record<string, number> = { fast: 500, med: 750, slow: 1000 }

export function parseTransition(node: XNode | undefined): Transition | undefined {
  if (!node) return undefined
  const effect = node.c.find((c) => !['p:sndAc', 'p:extLst', 'p14:sndAc'].includes(c.n))
  const dur = node.a['p14:dur'] !== undefined ? Number(node.a['p14:dur']) : SPEED[node.a.spd ?? 'fast'] ?? 500
  if (!effect) return dur > 0 && node.a['p14:dur'] ? { type: 'cut', dur: 0 } : undefined
  const type = effect.n.slice(effect.n.indexOf(':') + 1)
  const a = effect.a
  if (type === 'prstTrans') return { type: a.prst ?? 'fade', variant: a.invX === '1' ? 'invX' : undefined, dur }
  return {
    type,
    dir: a.dir ?? a.orient ?? (a.spokes ? `spokes${a.spokes}` : undefined),
    variant: a.orient && a.dir ? `${a.orient}-${a.dir}` : a.pattern ?? a.option,
    thruBlack: a.thruBlk === '1',
    dur,
  }
}
