import { hex, resolveColor, type RGBA } from './color'
import { child, children, path, type XNode } from './xml'

export interface ThemeFonts {
  latin: string
  ea: string
  cs: string
  /** script-specific fonts, e.g. Hang -> 맑은 고딕 */
  scripts: Record<string, string>
}

export interface Theme {
  colors: Record<string, RGBA>
  major: ThemeFonts
  minor: ThemeFonts
  fillStyles: XNode[]
  bgFillStyles: XNode[]
  lineStyles: XNode[]
  effectStyles: XNode[]
}

const EMPTY_FONTS: ThemeFonts = { latin: 'Calibri', ea: '', cs: '', scripts: {} }

export function parseTheme(root: XNode | undefined): Theme {
  const elements = child(root, 'a:themeElements')
  const scheme = child(elements, 'a:clrScheme')
  const colors: Record<string, RGBA> = {}
  for (const c of scheme?.c ?? []) {
    const name = c.n.slice(2)
    const value = resolveColor(c.c[0], { scheme: {}, map: {} })
    if (value) colors[name] = value
  }
  // sensible defaults so a damaged theme still renders
  for (const [k, v] of Object.entries({ dk1: '000000', lt1: 'FFFFFF', dk2: '44546A', lt2: 'E7E6E6', accent1: '4472C4', accent2: 'ED7D31', accent3: 'A5A5A5', accent4: 'FFC000', accent5: '5B9BD5', accent6: '70AD47', hlink: '0563C1', folHlink: '954F72' }))
    if (!colors[k]) colors[k] = hex(v)
  const fontScheme = child(elements, 'a:fontScheme')
  const fmt = child(elements, 'a:fmtScheme')
  return {
    colors,
    major: fonts(child(fontScheme, 'a:majorFont')),
    minor: fonts(child(fontScheme, 'a:minorFont')),
    fillStyles: path(fmt, 'a:fillStyleLst')?.c ?? [],
    bgFillStyles: path(fmt, 'a:bgFillStyleLst')?.c ?? [],
    lineStyles: path(fmt, 'a:lnStyleLst')?.c ?? [],
    effectStyles: path(fmt, 'a:effectStyleLst')?.c ?? [],
  }
}

function fonts(node: XNode | undefined): ThemeFonts {
  if (!node) return EMPTY_FONTS
  const scripts: Record<string, string> = {}
  for (const f of children(node, 'a:font')) if (f.a.script && f.a.typeface) scripts[f.a.script] = f.a.typeface
  return {
    latin: child(node, 'a:latin')?.a.typeface ?? 'Calibri',
    ea: child(node, 'a:ea')?.a.typeface ?? '',
    cs: child(node, 'a:cs')?.a.typeface ?? '',
    scripts,
  }
}

/** Resolves `+mj-lt`, `+mn-ea`, … theme font references. */
export function themeTypeface(face: string | undefined, theme: Theme, lang?: string): string | undefined {
  if (!face) return undefined
  if (!face.startsWith('+')) return face
  const set = face.startsWith('+mj') ? theme.major : theme.minor
  const kind = face.slice(-2)
  if (kind === 'lt') return set.latin
  if (kind === 'ea') return set.ea || scriptFont(set, lang) || set.latin
  if (kind === 'cs') return set.cs || set.latin
  return set.latin
}

function scriptFont(set: ThemeFonts, lang?: string): string | undefined {
  const l = (lang ?? '').toLowerCase()
  if (l.startsWith('ko')) return set.scripts.Hang
  if (l.startsWith('ja')) return set.scripts.Jpan
  if (l.startsWith('zh-tw') || l.startsWith('zh-hk')) return set.scripts.Hant
  if (l.startsWith('zh')) return set.scripts.Hans
  return set.scripts.Hang ?? set.scripts.Jpan ?? set.scripts.Hans
}
