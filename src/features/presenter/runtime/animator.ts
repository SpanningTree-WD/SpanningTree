import { hslToRgb, parseCss, rgbToHsl } from '../engine/color'
import type { AnimBehavior, AnimStep, AnimTarget, SlideModel } from '../engine/model'
import { keyOf, timeFilter } from '../engine/timing'
import type { RenderedSlide } from '../render/slide'
import { evaluate, type Vars } from './formula'

/**
 * Plays a slide's animations. Behaviors are evaluated every frame into a
 * per-target state (visibility, opacity, offset, scale, rotation, clip,
 * colors) and written to the DOM. The end state after every click step is
 * computed in advance so "previous" can step back instantly.
 */

interface State {
  visible: boolean
  opacity: number
  tx: number
  ty: number
  sx: number
  sy: number
  rot: number
  skewX: number
  skewY: number
  clip?: string
  mask?: string
  textColor?: string
  fillColor?: string
  lineColor?: string
  fillOn?: boolean
  lineOn?: boolean
  fontWeight?: string
  fontStyle?: string
  underline?: boolean
  fontScale?: number
}

const BASE: State = { visible: true, opacity: 1, tx: 0, ty: 0, sx: 1, sy: 1, rot: 0, skewX: 0, skewY: 0 }

interface Target {
  key: string
  els: HTMLElement[]
  /** base geometry in slide points */
  box: { x: number; y: number; w: number; h: number }
  baseTransform: string
}

export interface AnimatorOptions {
  slideWidth: number
  slideHeight: number
  /** fast-forward everything (prefers-reduced-motion) */
  reduceMotion?: boolean
}

export class SlideAnimator {
  private targets = new Map<string, Target>()
  private states: Map<string, State>[] = []
  private running?: { step: AnimStep; start: number; raf: number; resolve: () => void; from: Map<string, State>; done: boolean }
  private interactivePos = new Map<string, number>()
  /** number of main-sequence steps that have been played */
  position = 0

  constructor(
    private slide: SlideModel,
    private rendered: RenderedSlide,
    private opts: AnimatorOptions
  ) {
    const initial = new Map<string, State>()
    for (const t of slide.timing.initiallyHidden) initial.set(keyOf(t), { ...BASE, visible: false })
    this.states.push(initial)
    // precompute end states after each click
    for (const step of slide.timing.steps) this.states.push(this.endState(step, this.states[this.states.length - 1]))
  }

  get stepCount() {
    return this.slide.timing.steps.length
  }

  get isAnimating() {
    return !!this.running && !this.running.done
  }

  /** Puts the slide in the state after `n` main steps, without animating. */
  showStep(n: number) {
    this.stop()
    this.position = Math.max(0, Math.min(this.stepCount, n))
    this.applyAll(this.states[this.position])
  }

  /** Steps that start by themselves right after the slide (or the previous step) begins. */
  nextIsAuto(): AnimStep | undefined {
    const s = this.slide.timing.steps[this.position]
    return s?.auto ? s : undefined
  }

  /** Plays the next main-sequence step. Resolves when it finishes or is skipped. */
  playNext(): Promise<void> {
    if (this.running && !this.running.done) {
      this.finish()
      return Promise.resolve()
    }
    const step = this.slide.timing.steps[this.position]
    if (!step) return Promise.resolve()
    const from = this.states[this.position]
    this.position++
    return this.play(step, from, this.states[this.position])
  }

  /** Plays the next step of an interactive (trigger) sequence; returns false if the shape has none. */
  playTrigger(shapeId: string): boolean {
    const seq = this.slide.timing.interactive.find((s) => s.triggerShapeId === shapeId)
    if (!seq || !seq.steps.length) return false
    if (this.running && !this.running.done) this.finish()
    const pos = this.interactivePos.get(shapeId) ?? 0
    const step = seq.steps[pos % seq.steps.length]
    this.interactivePos.set(shapeId, pos + 1)
    const current = this.currentStates()
    void this.play(step, current, this.endState(step, current))
    return true
  }

  hasTrigger(shapeId: string) {
    return this.slide.timing.interactive.some((s) => s.triggerShapeId === shapeId)
  }

  /** Jumps a running step to its end. */
  finish() {
    const r = this.running
    if (!r || r.done) return
    cancelAnimationFrame(r.raf)
    r.done = true
    this.applyAll(this.endState(r.step, r.from))
    r.resolve()
  }

  stop() {
    const r = this.running
    if (r && !r.done) {
      cancelAnimationFrame(r.raf)
      r.done = true
      r.resolve()
    }
    this.running = undefined
  }

  dispose() {
    this.stop()
  }

  // ---------- internals ----------

  private currentStates(): Map<string, State> {
    // interactive steps build on whatever is on screen: the last main state is a good approximation
    return this.states[this.position]
  }

  private target(t: AnimTarget): Target | undefined {
    const key = keyOf(t)
    const hit = this.targets.get(key)
    if (hit) return hit
    const root = this.rendered.root
    const wrapper = root.querySelector<HTMLElement>(`[data-shape-id="${CSS.escape(t.shapeId)}"]`)
    if (!wrapper) return undefined
    let els: HTMLElement[] = [wrapper]
    if (t.paragraphs) {
      const [st, en] = t.paragraphs
      els = [...wrapper.querySelectorAll<HTMLElement>('.pp-p')].filter((p) => {
        const i = Number(p.dataset.para)
        return i >= st && i <= en
      })
    } else if (t.background) {
      els = [...wrapper.querySelectorAll<HTMLElement>(':scope > svg')]
    }
    if (!els.length) return undefined
    const box = offsetBox(wrapper, root)
    const target: Target = { key, els, box, baseTransform: wrapper.style.transform && !t.paragraphs ? wrapper.style.transform : '' }
    for (const el of els) if (!el.dataset.baseTransform) el.dataset.baseTransform = el === wrapper ? wrapper.style.transform : el.style.transform
    this.targets.set(key, target)
    return target
  }

  private vars(t: Target): Vars {
    const W = this.opts.slideWidth
    const H = this.opts.slideHeight
    return {
      '#ppt_x': (t.box.x + t.box.w / 2) / W,
      '#ppt_y': (t.box.y + t.box.h / 2) / H,
      '#ppt_w': t.box.w / W,
      '#ppt_h': t.box.h / H,
      '#ppt_r': 0,
      ppt_x: (t.box.x + t.box.w / 2) / W,
      ppt_y: (t.box.y + t.box.h / 2) / H,
      ppt_w: t.box.w / W,
      ppt_h: t.box.h / H,
      ppt_r: 0,
    }
  }

  private play(step: AnimStep, from: Map<string, State>, end: Map<string, State>): Promise<void> {
    this.stop()
    if (this.opts.reduceMotion || step.duration <= 0) {
      this.applyAll(end)
      this.fireMedia(step, Infinity, -1)
      return Promise.resolve()
    }
    return new Promise((resolve) => {
      const run = { step, start: performance.now(), raf: 0, resolve, from, done: false }
      this.running = run
      let lastT = -1
      const frame = (now: number) => {
        if (run.done) return
        const t = now - run.start
        this.applyAll(this.evaluateStep(step, from, t))
        this.fireMedia(step, t, lastT)
        lastT = t
        if (t >= step.duration) {
          run.done = true
          this.applyAll(end)
          resolve()
          return
        }
        run.raf = requestAnimationFrame(frame)
      }
      run.raf = requestAnimationFrame(frame)
    })
  }

  private fireMedia(step: AnimStep, t: number, lastT: number) {
    for (const e of step.effects)
      for (const b of e.behaviors) {
        if (b.type !== 'media') continue
        const at = e.begin + b.begin
        if (at <= t && at > lastT) {
          const m = this.rendered.media.get(b.target.shapeId)
          if (!m) continue
          if (b.command === 'play') void m.play().catch(() => undefined)
          else if (b.command === 'pause') m.pause()
          else if (b.command === 'stop') {
            m.pause()
            m.currentTime = Number(m.dataset.trimStart ?? 0) / 1000
          } else if (m.paused) void m.play().catch(() => undefined)
          else m.pause()
        }
      }
  }

  private endState(step: AnimStep, from: Map<string, State>): Map<string, State> {
    return this.evaluateStep(step, from, Infinity)
  }

  /** State of every target `t` ms into a step. */
  private evaluateStep(step: AnimStep, from: Map<string, State>, t: number): Map<string, State> {
    const out = new Map<string, State>()
    for (const [k, v] of from) out.set(k, { ...v })
    const behaviors: { b: AnimBehavior; begin: number }[] = []
    for (const e of step.effects) for (const b of e.behaviors) behaviors.push({ b, begin: e.begin + b.begin })
    behaviors.sort((a, b) => a.begin - b.begin)
    // effect transitions (reveal filters) only exist while they run
    const transient = new Map<string, { clip?: string; mask?: string; opacity?: number }>()
    for (const { b, begin } of behaviors) {
      if (b.type === 'media') continue
      const local = t - begin
      if (local < 0) continue
      const key = keyOf(b.target)
      const target = this.target(b.target)
      const state = out.get(key) ?? { ...BASE }
      out.set(key, state)
      if (b.type === 'set') {
        applySet(state, b.attr, b.to)
        continue
      }
      const p = progress(b, local)
      if (p === undefined) continue
      switch (b.type) {
        case 'anim':
          if (target) applyAnim(state, b, p, this.vars(target), this.opts)
          break
        case 'effect': {
          const running = local < b.dur * (b.autoRev ? 2 : 1) * Math.min(b.repeat, 100)
          if (running) {
            const fx = effectStyle(b.filter, b.transition === 'out' ? 1 - p : p)
            const tr = transient.get(key) ?? {}
            Object.assign(tr, fx)
            transient.set(key, tr)
          } else if (b.transition === 'out' && p >= 0.999) {
            // ended fully transitioned out (time filters and auto-reverse can bring it back):
            // hidden until a later set makes it visible again
            const tr = transient.get(key) ?? {}
            tr.opacity = 0
            transient.set(key, tr)
          }
          break
        }
        case 'motion':
          if (target) {
            const pt = pathPoint(b.path, p)
            state.tx = pt[0] * this.opts.slideWidth
            state.ty = pt[1] * this.opts.slideHeight
          }
          break
        case 'rotate':
          state.rot = (b.from ?? state.rot) + (b.to !== undefined ? (b.to - (b.from ?? 0)) * p : b.by * p)
          break
        case 'scale': {
          if (b.to) {
            const f = b.from ?? [1, 1]
            state.sx = f[0] + (b.to[0] - f[0]) * p
            state.sy = f[1] + (b.to[1] - f[1]) * p
          } else if (b.by) {
            // relative scale accumulates on the state the effect started from
            const s0 = from.get(key) ?? BASE
            state.sx = s0.sx * (1 + (b.by[0] - 1) * p)
            state.sy = s0.sy * (1 + (b.by[1] - 1) * p)
          }
          break
        }
        case 'color': {
          const c = colorAt(b, p, state)
          if (!c) break
          if (/fill/i.test(b.attr)) state.fillColor = c
          else if (/stroke/i.test(b.attr)) state.lineColor = c
          else state.textColor = c
          break
        }
      }
    }
    if (Number.isFinite(t)) {
      for (const [key, tr] of transient) {
        const s = out.get(key)
        if (!s) continue
        out.set(key, { ...s, clip: tr.clip, mask: tr.mask, opacity: s.opacity * (tr.opacity ?? 1) })
      }
    } else {
      for (const [key, tr] of transient) {
        if (tr.opacity === 0) {
          const s = out.get(key)
          if (s) out.set(key, { ...s, visible: false })
        }
      }
    }
    return out
  }

  private applyAll(states: Map<string, State>) {
    // targets that are not in the map return to their base state
    for (const [key, target] of this.targets) if (!states.has(key)) write(target, BASE)
    for (const [key, s] of states) {
      const target = this.targetByKey(key)
      if (target) write(target, s)
    }
  }

  private targetByKey(key: string): Target | undefined {
    const hit = this.targets.get(key)
    if (hit) return hit
    const [shapeId, range, bg] = key.split('|')
    const t: AnimTarget = { shapeId }
    if (range) t.paragraphs = range.split('-').map(Number) as [number, number]
    if (bg) t.background = true
    return this.target(t)
  }
}

function offsetBox(el: HTMLElement, root: HTMLElement) {
  let x = 0
  let y = 0
  let cur: HTMLElement | null = el
  while (cur && cur !== root) {
    x += cur.offsetLeft
    y += cur.offsetTop
    cur = cur.offsetParent as HTMLElement | null
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight }
}

/** Progress 0..1 for a behavior `local` ms after it begins, honoring accel/decel/autoRev/repeat. */
function progress(b: Exclude<AnimBehavior, { type: 'set' } | { type: 'media' }>, local: number): number | undefined {
  const dur = Math.max(1, b.dur)
  const cycle = b.autoRev ? dur * 2 : dur
  const total = cycle * Math.min(b.repeat, 1000)
  let t = local >= total ? (b.autoRev ? 0 : 1) : ((local % cycle) / dur)
  if (local >= total && !b.autoRev) t = 1
  else if (b.autoRev && t > 1) t = 2 - t
  t = Math.max(0, Math.min(1, t))
  t = ease(t, b.accel, b.decel)
  const f = timeFilter((b as { tmFilter?: string }).tmFilter)
  return f ? f(t) : t
}

function ease(t: number, a: number, d: number) {
  if (!a && !d) return t
  if (a + d > 1) {
    const s = a + d
    a /= s
    d /= s
  }
  const r = 1 / (1 - a / 2 - d / 2)
  if (t < a) return (r * t * t) / (2 * a)
  if (t <= 1 - d) return r * (t - a / 2)
  const u = 1 - t
  return 1 - (r * u * u) / (2 * d)
}

function applySet(s: State, attr: string, to: string) {
  switch (attr) {
    case 'style.visibility':
      s.visible = to !== 'hidden'
      break
    case 'style.opacity':
      s.opacity = Number(to)
      break
    case 'fill.on':
    case 'fill.type':
      s.fillOn = to !== 'false' && to !== 'none'
      break
    case 'stroke.on':
      s.lineOn = to !== 'false'
      break
    case 'style.color':
      s.textColor = to
      break
    case 'fillcolor':
    case 'fill.color':
      s.fillColor = to
      break
    case 'stroke.color':
      s.lineColor = to
      break
    case 'style.fontWeight':
      s.fontWeight = to
      break
    case 'style.fontStyle':
      s.fontStyle = to
      break
    case 'style.textDecorationUnderline':
      s.underline = to === 'true'
      break
    default:
      break
  }
}

function numericAt(b: Extract<AnimBehavior, { type: 'anim' }>, p: number, vars: Vars): number {
  if (b.keys.length) {
    const keys = b.keys
    let i = 1
    while (i < keys.length && keys[i].t < p) i++
    const k0 = keys[Math.max(0, i - 1)]
    const k1 = keys[Math.min(keys.length - 1, i)]
    const v0 = evaluate(k0.v || '0', { ...vars, $: p })
    const v1 = evaluate(k1.v || '0', { ...vars, $: p })
    let v: number
    if (b.calcmode === 'discrete' || k1 === k0) v = p >= k1.t ? v1 : v0
    else {
      const span = k1.t - k0.t
      const lp = span > 0 ? (p - k0.t) / span : 1
      v = v0 + (v1 - v0) * Math.max(0, Math.min(1, lp))
    }
    const fmla = (p >= k1.t ? k1.fmla : k0.fmla) ?? k0.fmla
    return fmla ? evaluate(fmla, { ...vars, $: v }) : v
  }
  const base = vars[`#${b.attr}`] ?? 0
  const from = b.from !== undefined ? evaluate(b.from, vars) : base
  if (b.to !== undefined) return from + (evaluate(b.to, vars) - from) * p
  if (b.by !== undefined) return from + evaluate(b.by, vars) * p
  return from
}

function applyAnim(s: State, b: Extract<AnimBehavior, { type: 'anim' }>, p: number, vars: Vars, o: AnimatorOptions) {
  const attr = b.attr
  if (b.valueType === 'str' || attr === 'style.visibility') {
    const key = b.keys.length ? [...b.keys].reverse().find((k) => k.t <= p) ?? b.keys[0] : undefined
    applySet(s, attr, key?.v ?? b.to ?? '')
    return
  }
  if (b.valueType === 'clr') {
    const key = b.keys.length ? [...b.keys].reverse().find((k) => k.t <= p) ?? b.keys[0] : undefined
    const c = key?.v ?? b.to
    if (c) applySet(s, attr, c)
    return
  }
  const v = numericAt(b, p, vars)
  switch (attr) {
    case 'ppt_x':
      s.tx = (v - vars['#ppt_x']) * o.slideWidth
      break
    case 'ppt_y':
      s.ty = (v - vars['#ppt_y']) * o.slideHeight
      break
    case 'ppt_w':
      s.sx = vars['#ppt_w'] ? v / vars['#ppt_w'] : 1
      break
    case 'ppt_h':
      s.sy = vars['#ppt_h'] ? v / vars['#ppt_h'] : 1
      break
    case 'r':
    case 'style.rotation':
      s.rot = v
      break
    case 'xshear':
      s.skewX = v
      break
    case 'yshear':
      s.skewY = v
      break
    case 'style.opacity':
      s.opacity = v
      break
    case 'ScaleX':
      s.sx = v
      break
    case 'ScaleY':
      s.sy = v
      break
    case 'style.fontSize':
      s.fontScale = v
      break
    default:
      break
  }
}

function colorAt(b: Extract<AnimBehavior, { type: 'color' }>, p: number, s: State): string | undefined {
  const fromCss = b.from ?? (/fill/i.test(b.attr) ? s.fillColor : /stroke/i.test(b.attr) ? s.lineColor : s.textColor)
  if (b.to) {
    const a = parseCss(fromCss ?? b.to)
    const c = parseCss(b.to)
    const mix = (x: number, y: number) => Math.round(x + (y - x) * p)
    return `rgba(${mix(a.r, c.r)}, ${mix(a.g, c.g)}, ${mix(a.b, c.b)}, ${a.a + (c.a - a.a) * p})`
  }
  if (b.by && fromCss) {
    const a = parseCss(fromCss)
    if (b.by.space === 'hsl') {
      const [h, sat, l] = rgbToHsl(a.r, a.g, a.b)
      const [r, g, bl] = hslToRgb(h + (b.by.h ?? 0) * p, Math.max(0, Math.min(1, sat + (b.by.s ?? 0) * p)), Math.max(0, Math.min(1, l + (b.by.l ?? 0) * p)))
      return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(bl)}, ${a.a})`
    }
    return `rgba(${Math.round(a.r + (b.by.r ?? 0) * 255 * p)}, ${Math.round(a.g + (b.by.g ?? 0) * 255 * p)}, ${Math.round(a.b + (b.by.b ?? 0) * 255 * p)}, ${a.a})`
  }
  return undefined
}

/** CSS clip/mask/opacity for animEffect reveal filters at progress p (0 = hidden, 1 = shown). */
export function effectStyle(filter: string, p: number): { clip?: string; mask?: string; opacity?: number } {
  const m = /^(\w+)(?:\((.*)\))?/.exec(filter.trim())
  const name = m?.[1] ?? 'fade'
  const arg = (m?.[2] ?? '').trim()
  const q = Math.max(0, Math.min(1, p))
  const pc = (v: number) => `${(v * 100).toFixed(2)}%`
  switch (name) {
    case 'fade':
    case 'dissolve':
    case 'image':
      return { opacity: q }
    case 'wipe': {
      const r = 1 - q
      if (arg === 'up') return { clip: `inset(${pc(r)} 0 0 0)` }
      if (arg === 'left') return { clip: `inset(0 0 0 ${pc(r)})` }
      if (arg === 'right') return { clip: `inset(0 ${pc(r)} 0 0)` }
      return { clip: `inset(0 0 ${pc(r)} 0)` }
    }
    case 'barn': {
      const r = (1 - q) / 2
      if (arg === 'inVertical' || arg === 'outVertical') return { clip: arg.startsWith('in') ? `inset(0 ${pc(r)})` : `inset(0 ${pc(r)})` }
      return { clip: `inset(${pc(r)} 0)` }
    }
    case 'box':
      return { clip: `inset(${pc((1 - q) / 2)})` }
    case 'circle':
      return { clip: `circle(${pc(q * 0.75)} at 50% 50%)` }
    case 'diamond': {
      const d = q * 100
      return { clip: `polygon(50% ${50 - d}%, ${50 + d}% 50%, 50% ${50 + d}%, ${50 - d}% 50%)` }
    }
    case 'plus': {
      const a = 50 - q * 50
      const b = 50 + q * 50
      const c = 50 - q * 100
      const e = 50 + q * 100
      return { clip: `polygon(${a}% ${c}%, ${b}% ${c}%, ${b}% ${a}%, ${e}% ${a}%, ${e}% ${b}%, ${b}% ${b}%, ${b}% ${e}%, ${a}% ${e}%, ${a}% ${b}%, ${c}% ${b}%, ${c}% ${a}%, ${a}% ${a}%)` }
    }
    case 'blinds':
    case 'checkerboard':
    case 'randombar': {
      const dir = arg === 'vertical' || arg === 'down' ? 'to right' : 'to bottom'
      const stripe = 100 / 6
      return { mask: `repeating-linear-gradient(${dir}, #000 0 ${(stripe * q).toFixed(2)}%, transparent ${(stripe * q).toFixed(2)}% ${stripe.toFixed(2)}%)` }
    }
    case 'strips': {
      const dir = { downLeft: 'to bottom left', upLeft: 'to top left', downRight: 'to bottom right', upRight: 'to top right' }[arg] ?? 'to bottom right'
      const edge = q * 120
      return { mask: `linear-gradient(${dir}, #000 ${(edge - 20).toFixed(1)}%, transparent ${edge.toFixed(1)}%)` }
    }
    case 'wedge':
      return { mask: `conic-gradient(from ${-180 * q}deg, #000 ${(360 * q).toFixed(1)}deg, transparent 0)` }
    case 'wheel': {
      const n = Number(arg) || 1
      const seg = 360 / n
      return { mask: `repeating-conic-gradient(#000 0 ${(seg * q).toFixed(2)}deg, transparent 0 ${seg.toFixed(2)}deg)` }
    }
    case 'slide': {
      const r = 1 - q
      const map: Record<string, string> = {
        fromTop: `inset(0 0 ${pc(r)} 0)`,
        fromBottom: `inset(${pc(r)} 0 0 0)`,
        fromLeft: `inset(0 ${pc(r)} 0 0)`,
        fromRight: `inset(0 0 0 ${pc(r)})`,
      }
      return { clip: map[arg] ?? map.fromBottom }
    }
    default:
      return { opacity: q }
  }
}

/** Point on a motion path ("M 0 0 L 0.25 0.33 E") at progress p, by arc length. */
const pathCache = new Map<string, { pts: [number, number][]; len: number[] }>()

export function pathPoint(path: string, p: number): [number, number] {
  let poly = pathCache.get(path)
  if (!poly) {
    poly = flatten(path)
    pathCache.set(path, poly)
  }
  const { pts, len } = poly
  if (pts.length === 0) return [0, 0]
  if (pts.length === 1) return pts[0]
  const total = len[len.length - 1]
  const d = total * Math.max(0, Math.min(1, p))
  let i = 1
  while (i < len.length - 1 && len[i] < d) i++
  const seg = len[i] - len[i - 1]
  const f = seg > 0 ? (d - len[i - 1]) / seg : 0
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]
}

function flatten(path: string): { pts: [number, number][]; len: number[] } {
  const tokens = path.match(/[MLCQZEmlcqze]|-?\d*\.?\d+(?:[eE][-+]?\d+)?/g) ?? []
  const pts: [number, number][] = []
  let i = 0
  let cmd = 'M'
  let cur: [number, number] = [0, 0]
  let start: [number, number] = [0, 0]
  const num = () => Number(tokens[i++])
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++]
    const rel = cmd === cmd.toLowerCase()
    const C = cmd.toUpperCase()
    const off = (x: number, y: number): [number, number] => (rel ? [cur[0] + x, cur[1] + y] : [x, y])
    if (C === 'M') {
      cur = off(num(), num())
      start = cur
      pts.push(cur)
      cmd = rel ? 'l' : 'L'
    } else if (C === 'L') {
      cur = off(num(), num())
      pts.push(cur)
    } else if (C === 'C') {
      const c1 = off(num(), num())
      const c2 = off(num(), num())
      const end = off(num(), num())
      for (let k = 1; k <= 16; k++) {
        const t = k / 16
        const u = 1 - t
        pts.push([
          u * u * u * cur[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * end[0],
          u * u * u * cur[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * end[1],
        ])
      }
      cur = end
    } else if (C === 'Q') {
      const c1 = off(num(), num())
      const end = off(num(), num())
      for (let k = 1; k <= 12; k++) {
        const t = k / 12
        const u = 1 - t
        pts.push([u * u * cur[0] + 2 * u * t * c1[0] + t * t * end[0], u * u * cur[1] + 2 * u * t * c1[1] + t * t * end[1]])
      }
      cur = end
    } else if (C === 'Z') {
      cur = start
      pts.push(cur)
    } else if (C === 'E') {
      break
    } else i++
  }
  const len = [0]
  for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]))
  return { pts, len }
}

function write(t: Target, s: State) {
  for (const el of t.els) {
    const base = el.dataset.baseTransform ?? ''
    const parts: string[] = []
    if (s.tx || s.ty) parts.push(`translate(${s.tx.toFixed(2)}px, ${s.ty.toFixed(2)}px)`)
    if (base) parts.push(base)
    if (s.rot) parts.push(`rotate(${s.rot.toFixed(2)}deg)`)
    if (s.skewX || s.skewY) parts.push(`skew(${s.skewX}deg, ${s.skewY}deg)`)
    if (s.sx !== 1 || s.sy !== 1) parts.push(`scale(${s.sx.toFixed(4)}, ${s.sy.toFixed(4)})`)
    el.style.transform = parts.join(' ')
    el.style.visibility = s.visible ? '' : 'hidden'
    el.style.opacity = s.opacity >= 1 ? '' : String(Math.max(0, s.opacity))
    el.style.clipPath = s.clip ?? ''
    el.style.setProperty('-webkit-clip-path', s.clip ?? '')
    el.style.maskImage = s.mask ?? ''
    el.style.setProperty('-webkit-mask-image', s.mask ?? '')
    const spans = el.querySelectorAll<HTMLElement>('.pp-p span')
    if (spans.length) {
      overrideStyle(spans, 'color', s.textColor)
      overrideStyle(spans, 'fontWeight', s.fontWeight === undefined ? undefined : s.fontWeight === 'bold' ? '700' : s.fontWeight)
      overrideStyle(spans, 'fontStyle', s.fontStyle)
      overrideStyle(spans, 'textDecorationLine', s.underline === undefined ? undefined : s.underline ? 'underline' : 'none')
    }
    const text = el.querySelector<HTMLElement>('.pp-text')
    if (text) {
      if (text.dataset.baseFs === undefined) text.dataset.baseFs = text.style.getPropertyValue('--pp-fs') || '1'
      text.style.setProperty('--pp-fs', s.fontScale !== undefined ? String(s.fontScale * Number(text.dataset.baseFs)) : text.dataset.baseFs)
    }
    for (const path of el.querySelectorAll<SVGPathElement>(':scope > svg path')) {
      path.style.fill = s.fillOn === false ? 'none' : s.fillColor !== undefined && path.getAttribute('fill') !== 'none' ? s.fillColor : ''
      path.style.stroke = s.lineOn === false ? 'none' : s.lineColor !== undefined && path.getAttribute('stroke') ? s.lineColor : ''
    }
  }
}

/** Sets an animated style on text spans, remembering the original so it can be restored. */
function overrideStyle(spans: NodeListOf<HTMLElement>, prop: 'color' | 'fontWeight' | 'fontStyle' | 'textDecorationLine', value: string | undefined) {
  const key = `orig${prop[0].toUpperCase()}${prop.slice(1)}`
  for (const span of spans) {
    if (value !== undefined) {
      if (span.dataset[key] === undefined) span.dataset[key] = span.style[prop]
      span.style[prop] = value
    } else if (span.dataset[key] !== undefined) {
      span.style[prop] = span.dataset[key]!
      delete span.dataset[key]
    }
  }
}
