/**
 * Minimal, fast XML reader for Office Open XML parts.
 *
 * - Element and attribute prefixes are rewritten to canonical prefixes based on
 *   their namespace URI, so files written by PowerPoint, Google Slides, Keynote or
 *   LibreOffice look the same to the rest of the engine (e.g. always `a:solidFill`).
 * - `mc:AlternateContent` is resolved while parsing: the first `mc:Choice` whose
 *   required namespaces the engine supports is used, otherwise `mc:Fallback`.
 * - Works in browsers, workers and Node (no DOMParser).
 */

export interface XNode {
  /** canonical qualified name, e.g. `p:sp` */
  n: string
  /** attributes with canonical prefixes, e.g. `r:embed` */
  a: Record<string, string>
  /** element children in document order */
  c: XNode[]
  /** concatenated direct text content */
  t: string
}

const NS: Record<string, string> = {
  'http://schemas.openxmlformats.org/presentationml/2006/main': 'p',
  'http://purl.oclc.org/ooxml/presentationml/main': 'p',
  'http://schemas.openxmlformats.org/drawingml/2006/main': 'a',
  'http://purl.oclc.org/ooxml/drawingml/main': 'a',
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships': 'r',
  'http://purl.oclc.org/ooxml/officeDocument/relationships': 'r',
  'http://schemas.openxmlformats.org/markup-compatibility/2006': 'mc',
  'http://schemas.microsoft.com/office/powerpoint/2010/main': 'p14',
  'http://schemas.microsoft.com/office/powerpoint/2012/main': 'p15',
  'http://schemas.microsoft.com/office/powerpoint/2015/09/main': 'p159',
  'http://schemas.microsoft.com/office/powerpoint/2017/10/main': 'p1710',
  'http://schemas.microsoft.com/office/powerpoint/2018/8/main': 'p188',
  'http://schemas.microsoft.com/office/drawing/2010/main': 'a14',
  'http://schemas.microsoft.com/office/drawing/2014/main': 'a16',
  'http://schemas.microsoft.com/office/drawing/2017/decorative': 'adec',
  'http://schemas.openxmlformats.org/drawingml/2006/chart': 'c',
  'http://schemas.microsoft.com/office/drawing/2012/chart': 'c15',
  'http://schemas.microsoft.com/office/drawing/2014/chartex': 'cx',
  'http://schemas.openxmlformats.org/drawingml/2006/chartDrawing': 'cdr',
  'http://schemas.openxmlformats.org/drawingml/2006/diagram': 'dgm',
  'http://schemas.microsoft.com/office/drawing/2008/diagram': 'dsp',
  'http://schemas.openxmlformats.org/drawingml/2006/picture': 'pic',
  'http://schemas.openxmlformats.org/officeDocument/2006/math': 'm',
  'http://schemas.openxmlformats.org/package/2006/relationships': 'rel',
  'http://schemas.openxmlformats.org/package/2006/content-types': 'ct',
  'urn:schemas-microsoft-com:vml': 'v',
  'urn:schemas-microsoft-com:office:office': 'o',
  'http://schemas.openxmlformats.org/officeDocument/2006/extended-properties': 'ep',
  'http://www.w3.org/XML/1998/namespace': 'xml',
}

/** Namespaces whose `mc:Choice` content the engine understands. */
const SUPPORTED_CHOICES = new Set(['p14', 'p15', 'p159', 'a16', 'adec', 'p1710', 'p188'])

const ENTITY: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }

function decode(s: string): string {
  if (s.indexOf('&') < 0) return s
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-z]+);/g, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : m
    }
    return ENTITY[e] ?? m
  })
}

interface Frame {
  node: XNode
  /** prefix -> canonical prefix, inherited */
  map: Record<string, string>
  rawPrefixes: Record<string, string>
}

function canon(qname: string, map: Record<string, string>): string {
  const i = qname.indexOf(':')
  if (i < 0) {
    const d = map['']
    return d ? `${d}:${qname}` : qname
  }
  const p = qname.slice(0, i)
  const c = map[p]
  return c ? `${c}:${qname.slice(i + 1)}` : qname
}

function canonAttr(qname: string, map: Record<string, string>): string {
  const i = qname.indexOf(':')
  if (i < 0) return qname // unprefixed attributes are in no namespace
  const p = qname.slice(0, i)
  if (p === 'xmlns') return qname
  const c = map[p]
  return c ? `${c}:${qname.slice(i + 1)}` : qname
}

const ATTR_RE = /([^\s=/>]+)\s*=\s*("([^"]*)"|'([^']*)')/g

export function parseXml(src: string): XNode {
  const root: XNode = { n: '#root', a: {}, c: [], t: '' }
  const stack: Frame[] = [{ node: root, map: { xml: 'xml' }, rawPrefixes: {} }]
  let i = 0
  const len = src.length
  while (i < len) {
    const lt = src.indexOf('<', i)
    if (lt < 0) break
    if (lt > i) {
      const top = stack[stack.length - 1]
      top.node.t += decode(src.slice(i, lt))
    }
    const ch = src.charCodeAt(lt + 1)
    if (ch === 63 /* ? */) {
      const e = src.indexOf('?>', lt)
      i = e < 0 ? len : e + 2
      continue
    }
    if (ch === 33 /* ! */) {
      if (src.startsWith('<!--', lt)) {
        const e = src.indexOf('-->', lt)
        i = e < 0 ? len : e + 3
      } else if (src.startsWith('<![CDATA[', lt)) {
        const e = src.indexOf(']]>', lt)
        const top = stack[stack.length - 1]
        top.node.t += src.slice(lt + 9, e < 0 ? len : e)
        i = e < 0 ? len : e + 3
      } else {
        const e = src.indexOf('>', lt)
        i = e < 0 ? len : e + 1
      }
      continue
    }
    const gt = findTagEnd(src, lt)
    if (ch === 47 /* / */) {
      // closing tag
      const frame = stack.pop()
      if (frame && stack.length) finishElement(frame, stack[stack.length - 1])
      if (!stack.length) break
      i = gt + 1
      continue
    }
    const selfClose = src.charCodeAt(gt - 1) === 47
    const body = src.slice(lt + 1, selfClose ? gt - 1 : gt)
    const sp = body.search(/[\s]/)
    const rawName = sp < 0 ? body : body.slice(0, sp)
    const attrSrc = sp < 0 ? '' : body.slice(sp)
    const parent = stack[stack.length - 1]
    let map = parent.map
    const rawAttrs: [string, string][] = []
    if (attrSrc) {
      ATTR_RE.lastIndex = 0
      let m: RegExpExecArray | null
      while ((m = ATTR_RE.exec(attrSrc))) {
        const name = m[1]
        const value = decode(m[3] ?? m[4] ?? '')
        if (name === 'xmlns' || name.startsWith('xmlns:')) {
          if (map === parent.map) map = { ...parent.map }
          const prefix = name === 'xmlns' ? '' : name.slice(6)
          map[prefix] = NS[value] ?? prefix
        } else rawAttrs.push([name, value])
      }
    }
    const a: Record<string, string> = {}
    for (const [k, v] of rawAttrs) a[canonAttr(k, map)] = v
    const node: XNode = { n: canon(rawName, map), a, c: [], t: '' }
    const frame: Frame = { node, map, rawPrefixes: {} }
    if (selfClose) finishElement(frame, parent)
    else stack.push(frame)
    i = gt + 1
  }
  while (stack.length > 1) {
    const frame = stack.pop()!
    finishElement(frame, stack[stack.length - 1])
  }
  return root.c[0] ?? root
}

function findTagEnd(src: string, from: number): number {
  let q = 0
  for (let j = from + 1; j < src.length; j++) {
    const c = src.charCodeAt(j)
    if (q) {
      if (c === q) q = 0
    } else if (c === 34 || c === 39) q = c
    else if (c === 62) return j
  }
  return src.length - 1
}

function finishElement(frame: Frame, parent: Frame) {
  const node = frame.node
  if (node.n === 'mc:AlternateContent') {
    const chosen = chooseAlternate(node, frame.map)
    if (chosen) for (const child of chosen.c) parent.node.c.push(child)
    return
  }
  parent.node.c.push(node)
}

function chooseAlternate(node: XNode, map: Record<string, string>): XNode | undefined {
  for (const branch of node.c) {
    if (branch.n === 'mc:Choice') {
      const req = (branch.a.Requires ?? '').split(/\s+/).filter(Boolean)
      if (req.every((p) => SUPPORTED_CHOICES.has(map[p] ?? p))) return branch
    }
  }
  return node.c.find((b) => b.n === 'mc:Fallback')
}

// ---------- query helpers ----------

export const child = (node: XNode | undefined, name: string): XNode | undefined =>
  node?.c.find((c) => c.n === name)

export const children = (node: XNode | undefined, name: string): XNode[] =>
  node ? node.c.filter((c) => c.n === name) : []

/** Follows a path of child names, e.g. `path(sp, 'p:spPr', 'a:xfrm')`. */
export function path(node: XNode | undefined, ...names: string[]): XNode | undefined {
  let cur = node
  for (const n of names) {
    cur = child(cur, n)
    if (!cur) return undefined
  }
  return cur
}

export const attr = (node: XNode | undefined, name: string): string | undefined => node?.a[name]

export function num(node: XNode | undefined, name: string, fallback?: number): number | undefined {
  const v = node?.a[name]
  if (v === undefined || v === '') return fallback
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

export function bool(node: XNode | undefined, name: string, fallback?: boolean): boolean | undefined {
  const v = node?.a[name]
  if (v === undefined) return fallback
  return v === '1' || v === 'true' || v === 'on'
}

/** Depth-first search for the first descendant with a given name. */
export function find(node: XNode | undefined, name: string): XNode | undefined {
  if (!node) return undefined
  for (const c of node.c) {
    if (c.n === name) return c
    const f = find(c, name)
    if (f) return f
  }
  return undefined
}

export function findAll(node: XNode | undefined, name: string, out: XNode[] = []): XNode[] {
  if (!node) return out
  for (const c of node.c) {
    if (c.n === name) out.push(c)
    findAll(c, name, out)
  }
  return out
}

/** Local name without prefix. */
export const local = (n: string) => n.slice(n.indexOf(':') + 1)
