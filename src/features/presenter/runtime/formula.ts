/**
 * Evaluator for PowerPoint animation formulas, e.g.
 * `#ppt_x+(cos(-2*pi*(1-$))*-#ppt_x-sin(-2*pi*(1-$))*(1-#ppt_y))*(1-$)`.
 * Supports + - * / ^, unary minus, parentheses, the variables #ppt_x/#ppt_y/
 * #ppt_w/#ppt_h/#ppt_r/$/pi/e, and the functions PowerPoint documents.
 */
export type Vars = Record<string, number>

const FUNCS: Record<string, (...a: number[]) => number> = {
  abs: Math.abs,
  acos: Math.acos,
  asin: Math.asin,
  atan: Math.atan,
  ceil: Math.ceil,
  cos: Math.cos,
  cosh: Math.cosh,
  deg: (x) => (x * 180) / Math.PI,
  exp: Math.exp,
  floor: Math.floor,
  ln: Math.log,
  log: Math.log10,
  max: Math.max,
  min: Math.min,
  rad: (x) => (x * Math.PI) / 180,
  rand: (x = 1) => Math.random() * x,
  sin: Math.sin,
  sinh: Math.sinh,
  sqrt: (x) => Math.sqrt(Math.max(0, x)),
  tan: Math.tan,
  tanh: Math.tanh,
}

const cache = new Map<string, (v: Vars) => number>()

export function evaluate(src: string, vars: Vars): number {
  let fn = cache.get(src)
  if (!fn) {
    try {
      fn = compile(src)
    } catch {
      const n = Number(src)
      fn = () => (Number.isFinite(n) ? n : 0)
    }
    cache.set(src, fn)
  }
  const r = fn(vars)
  return Number.isFinite(r) ? r : 0
}

type Node = (v: Vars) => number

function compile(src: string): Node {
  const tokens = src.match(/#?[A-Za-z_][\w]*|\$|\d*\.\d+(?:[eE][-+]?\d+)?|\d+(?:\.\d*)?(?:[eE][-+]?\d+)?|[-+*/^(),]/g) ?? []
  let i = 0
  const peek = () => tokens[i]
  const next = () => tokens[i++]
  const expr = (): Node => {
    let left = term()
    while (peek() === '+' || peek() === '-') {
      const op = next()
      const right = term()
      const l = left
      left = op === '+' ? (v) => l(v) + right(v) : (v) => l(v) - right(v)
    }
    return left
  }
  const term = (): Node => {
    let left = power()
    while (peek() === '*' || peek() === '/') {
      const op = next()
      const right = power()
      const l = left
      left = op === '*' ? (v) => l(v) * right(v) : (v) => l(v) / right(v)
    }
    return left
  }
  const power = (): Node => {
    const base = unary()
    if (peek() === '^') {
      next()
      const exp = power()
      return (v) => Math.pow(base(v), exp(v))
    }
    return base
  }
  const unary = (): Node => {
    if (peek() === '-') {
      next()
      const u = unary()
      return (v) => -u(v)
    }
    if (peek() === '+') {
      next()
      return unary()
    }
    return primary()
  }
  const primary = (): Node => {
    const t = next()
    if (t === undefined) return () => 0
    if (t === '(') {
      const e = expr()
      if (peek() === ')') next()
      return e
    }
    if (/^[\d.]/.test(t)) {
      const n = Number(t)
      return () => n
    }
    if (t === '$') return (v) => v.$ ?? 0
    const name = t.toLowerCase()
    if (peek() === '(' && FUNCS[name]) {
      next()
      const args: Node[] = []
      if (peek() !== ')') {
        args.push(expr())
        while (peek() === ',') {
          next()
          args.push(expr())
        }
      }
      if (peek() === ')') next()
      const f = FUNCS[name]
      return (v) => f(...args.map((a) => a(v)))
    }
    if (name === 'pi') return () => Math.PI
    if (name === 'e') return () => Math.E
    return (v) => v[name] ?? v[t] ?? 0
  }
  const e = expr()
  return e
}
