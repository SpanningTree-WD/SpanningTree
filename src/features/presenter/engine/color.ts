import type { XNode } from './xml'

export interface RGBA {
  r: number // 0..255
  g: number
  b: number
  a: number // 0..1
}

export interface ColorContext {
  scheme: Record<string, RGBA>
  /** clrMap: bg1 -> lt1 ... */
  map: Record<string, string>
  /** placeholder color for theme style references */
  phClr?: RGBA
}

const COLOR_ELEMENTS = new Set(['a:srgbClr', 'a:scrgbClr', 'a:hslClr', 'a:sysClr', 'a:schemeClr', 'a:prstClr'])

export const isColorNode = (n: XNode) => COLOR_ELEMENTS.has(n.n)

/** Finds the first color element among a node's children. */
export function colorChild(node: XNode | undefined): XNode | undefined {
  return node?.c.find(isColorNode)
}

export function hex(h: string | undefined): RGBA {
  const s = (h ?? '000000').replace('#', '')
  const v = parseInt(s.length === 3 ? s.replace(/./g, '$&$&') : s.slice(0, 6), 16)
  if (!Number.isFinite(v)) return { r: 0, g: 0, b: 0, a: 1 }
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255, a: 1 }
}

export function css(c: RGBA): string {
  const r = Math.round(clamp(c.r, 0, 255))
  const g = Math.round(clamp(c.g, 0, 255))
  const b = Math.round(clamp(c.b, 0, 255))
  const a = clamp(c.a, 0, 1)
  return a >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(4)})`
}

/** Parses a CSS color produced by `css()` back to RGBA. */
export function parseCss(s: string): RGBA {
  const m = /rgba?\(([^)]+)\)/.exec(s)
  if (!m) return s.startsWith('#') ? hex(s) : { r: 0, g: 0, b: 0, a: 1 }
  const [r, g, b, a] = m[1].split(',').map((x) => Number(x.trim()))
  return { r, g, b, a: a ?? 1 }
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)

export function resolveColor(node: XNode | undefined, ctx: ColorContext): RGBA | undefined {
  if (!node) return undefined
  let c: RGBA | undefined
  switch (node.n) {
    case 'a:srgbClr':
      c = hex(node.a.val)
      break
    case 'a:scrgbClr':
      c = {
        r: toSrgb(Number(node.a.r ?? 0) / 100000) * 255,
        g: toSrgb(Number(node.a.g ?? 0) / 100000) * 255,
        b: toSrgb(Number(node.a.b ?? 0) / 100000) * 255,
        a: 1,
      }
      break
    case 'a:hslClr': {
      const [r, g, b] = hslToRgb(Number(node.a.hue ?? 0) / 60000, Number(node.a.sat ?? 0) / 100000, Number(node.a.lum ?? 0) / 100000)
      c = { r, g, b, a: 1 }
      break
    }
    case 'a:sysClr':
      c = hex(node.a.lastClr ?? (node.a.val === 'window' ? 'FFFFFF' : '000000'))
      break
    case 'a:schemeClr': {
      const val = node.a.val ?? 'tx1'
      if (val === 'phClr') c = ctx.phClr ? { ...ctx.phClr } : { r: 0, g: 0, b: 0, a: 1 }
      else {
        const mapped = ctx.map[val] ?? val
        const base = ctx.scheme[mapped] ?? ctx.scheme[val]
        c = base ? { ...base } : { r: 0, g: 0, b: 0, a: 1 }
      }
      break
    }
    case 'a:prstClr':
      c = hex(PRESET[(node.a.val ?? 'black').toLowerCase()] ?? '000000')
      break
    default:
      return undefined
  }
  return applyTransforms(c, node.c)
}

export function resolveCss(node: XNode | undefined, ctx: ColorContext): string | undefined {
  const c = resolveColor(node, ctx)
  return c ? css(c) : undefined
}

function applyTransforms(input: RGBA, mods: XNode[]): RGBA {
  let c = input
  for (const m of mods) {
    const v = Number(m.a.val ?? 0) / 100000
    switch (m.n) {
      case 'a:alpha':
        c = { ...c, a: v }
        break
      case 'a:alphaOff':
        c = { ...c, a: clamp(c.a + v, 0, 1) }
        break
      case 'a:alphaMod':
        c = { ...c, a: clamp(c.a * v, 0, 1) }
        break
      case 'a:tint': {
        // DrawingML tint/shade operate on linear (scRGB) components
        const f = (x: number) => toSrgb(toLinear(x / 255) * v + (1 - v)) * 255
        c = { ...c, r: f(c.r), g: f(c.g), b: f(c.b) }
        break
      }
      case 'a:shade': {
        const f = (x: number) => toSrgb(toLinear(x / 255) * v) * 255
        c = { ...c, r: f(c.r), g: f(c.g), b: f(c.b) }
        break
      }
      case 'a:comp': {
        const [h, s, l] = rgbToHsl(c.r, c.g, c.b)
        const [r, g, b] = hslToRgb((h + 180) % 360, s, l)
        c = { ...c, r, g, b }
        break
      }
      case 'a:inv':
        c = { ...c, r: 255 - c.r, g: 255 - c.g, b: 255 - c.b }
        break
      case 'a:gray': {
        const y = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b
        c = { ...c, r: y, g: y, b: y }
        break
      }
      case 'a:gamma': {
        const f = (x: number) => toSrgb(x / 255) * 255
        c = { ...c, r: f(c.r), g: f(c.g), b: f(c.b) }
        break
      }
      case 'a:invGamma': {
        const f = (x: number) => toLinear(x / 255) * 255
        c = { ...c, r: f(c.r), g: f(c.g), b: f(c.b) }
        break
      }
      case 'a:red':
        c = { ...c, r: toSrgb(v) * 255 }
        break
      case 'a:redOff':
        c = { ...c, r: toSrgb(clamp(toLinear(c.r / 255) + v, 0, 1)) * 255 }
        break
      case 'a:redMod':
        c = { ...c, r: toSrgb(clamp(toLinear(c.r / 255) * v, 0, 1)) * 255 }
        break
      case 'a:green':
        c = { ...c, g: toSrgb(v) * 255 }
        break
      case 'a:greenOff':
        c = { ...c, g: toSrgb(clamp(toLinear(c.g / 255) + v, 0, 1)) * 255 }
        break
      case 'a:greenMod':
        c = { ...c, g: toSrgb(clamp(toLinear(c.g / 255) * v, 0, 1)) * 255 }
        break
      case 'a:blue':
        c = { ...c, b: toSrgb(v) * 255 }
        break
      case 'a:blueOff':
        c = { ...c, b: toSrgb(clamp(toLinear(c.b / 255) + v, 0, 1)) * 255 }
        break
      case 'a:blueMod':
        c = { ...c, b: toSrgb(clamp(toLinear(c.b / 255) * v, 0, 1)) * 255 }
        break
      case 'a:hue':
      case 'a:hueOff':
      case 'a:hueMod':
      case 'a:sat':
      case 'a:satOff':
      case 'a:satMod':
      case 'a:lum':
      case 'a:lumOff':
      case 'a:lumMod': {
        let [h, s, l] = rgbToHsl(c.r, c.g, c.b)
        const raw = Number(m.a.val ?? 0)
        if (m.n === 'a:hue') h = raw / 60000
        else if (m.n === 'a:hueOff') h = (h + raw / 60000) % 360
        else if (m.n === 'a:hueMod') h = (h * v) % 360
        else if (m.n === 'a:sat') s = v
        else if (m.n === 'a:satOff') s = clamp(s + v, 0, 1)
        else if (m.n === 'a:satMod') s = clamp(s * v, 0, 1)
        else if (m.n === 'a:lum') l = v
        else if (m.n === 'a:lumOff') l = clamp(l + v, 0, 1)
        else if (m.n === 'a:lumMod') l = clamp(l * v, 0, 1)
        if (h < 0) h += 360
        const [r, g, b] = hslToRgb(h, s, l)
        c = { ...c, r, g, b }
        break
      }
      default:
        break
    }
  }
  return c
}

function toLinear(x: number) {
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
}
function toSrgb(x: number) {
  x = clamp(x, 0, 1)
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h: number
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h * 60, s, l]
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360
  if (s === 0) return [l * 255, l * 255, l * 255]
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const hk = h / 360
  const f = (t: number) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  return [f(hk + 1 / 3) * 255, f(hk) * 255, f(hk - 1 / 3) * 255]
}

/** DrawingML preset colors (ST_PresetColorVal), lower-cased. */
const PRESET: Record<string, string> = {
  aliceblue: 'F0F8FF', antiquewhite: 'FAEBD7', aqua: '00FFFF', aquamarine: '7FFFD4', azure: 'F0FFFF', beige: 'F5F5DC',
  bisque: 'FFE4C4', black: '000000', blanchedalmond: 'FFEBCD', blue: '0000FF', blueviolet: '8A2BE2', brown: 'A52A2A',
  burlywood: 'DEB887', cadetblue: '5F9EA0', chartreuse: '7FFF00', chocolate: 'D2691E', coral: 'FF7F50',
  cornflowerblue: '6495ED', cornsilk: 'FFF8DC', crimson: 'DC143C', cyan: '00FFFF', dkblue: '00008B', dkcyan: '008B8B',
  dkgoldenrod: 'B8860B', dkgray: 'A9A9A9', dkgrey: 'A9A9A9', dkgreen: '006400', dkkhaki: 'BDB76B', dkmagenta: '8B008B',
  dkolivegreen: '556B2F', dkorange: 'FF8C00', dkorchid: '9932CC', dkred: '8B0000', dksalmon: 'E9967A',
  dkseagreen: '8FBC8F', dkslateblue: '483D8B', dkslategray: '2F4F4F', dkslategrey: '2F4F4F', dkturquoise: '00CED1',
  dkviolet: '9400D3', darkblue: '00008B', darkcyan: '008B8B', darkgoldenrod: 'B8860B', darkgray: 'A9A9A9',
  darkgreen: '006400', darkkhaki: 'BDB76B', darkmagenta: '8B008B', darkolivegreen: '556B2F', darkorange: 'FF8C00',
  darkorchid: '9932CC', darkred: '8B0000', darksalmon: 'E9967A', darkseagreen: '8FBC8F', darkslateblue: '483D8B',
  darkslategray: '2F4F4F', darkturquoise: '00CED1', darkviolet: '9400D3', deeppink: 'FF1493', deepskyblue: '00BFFF',
  dimgray: '696969', dimgrey: '696969', dodgerblue: '1E90FF', firebrick: 'B22222', floralwhite: 'FFFAF0',
  forestgreen: '228B22', fuchsia: 'FF00FF', gainsboro: 'DCDCDC', ghostwhite: 'F8F8FF', gold: 'FFD700',
  goldenrod: 'DAA520', gray: '808080', grey: '808080', green: '008000', greenyellow: 'ADFF2F', honeydew: 'F0FFF0',
  hotpink: 'FF69B4', indianred: 'CD5C5C', indigo: '4B0082', ivory: 'FFFFF0', khaki: 'F0E68C', lavender: 'E6E6FA',
  lavenderblush: 'FFF0F5', lawngreen: '7CFC00', lemonchiffon: 'FFFACD', ltblue: 'ADD8E6', ltcoral: 'F08080',
  ltcyan: 'E0FFFF', ltgoldenrodyellow: 'FAFAD2', ltgray: 'D3D3D3', ltgrey: 'D3D3D3', ltgreen: '90EE90', ltpink: 'FFB6C1',
  ltsalmon: 'FFA07A', ltseagreen: '20B2AA', ltskyblue: '87CEFA', ltslategray: '778899', ltslategrey: '778899',
  ltsteelblue: 'B0C4DE', ltyellow: 'FFFFE0', lightblue: 'ADD8E6', lightcoral: 'F08080', lightcyan: 'E0FFFF',
  lightgray: 'D3D3D3', lightgreen: '90EE90', lightpink: 'FFB6C1', lightsalmon: 'FFA07A', lightseagreen: '20B2AA',
  lightskyblue: '87CEFA', lightslategray: '778899', lightsteelblue: 'B0C4DE', lightyellow: 'FFFFE0', lime: '00FF00',
  limegreen: '32CD32', linen: 'FAF0E6', magenta: 'FF00FF', maroon: '800000', medaquamarine: '66CDAA', medblue: '0000CD',
  medorchid: 'BA55D3', medpurple: '9370DB', medseagreen: '3CB371', medslateblue: '7B68EE', medspringgreen: '00FA9A',
  medturquoise: '48D1CC', medvioletred: 'C71585', mediumaquamarine: '66CDAA', mediumblue: '0000CD',
  mediumorchid: 'BA55D3', mediumpurple: '9370DB', mediumseagreen: '3CB371', mediumslateblue: '7B68EE',
  mediumspringgreen: '00FA9A', mediumturquoise: '48D1CC', mediumvioletred: 'C71585', midnightblue: '191970',
  mintcream: 'F5FFFA', mistyrose: 'FFE4E1', moccasin: 'FFE4B5', navajowhite: 'FFDEAD', navy: '000080',
  oldlace: 'FDF5E6', olive: '808000', olivedrab: '6B8E23', orange: 'FFA500', orangered: 'FF4500', orchid: 'DA70D6',
  palegoldenrod: 'EEE8AA', palegreen: '98FB98', paleturquoise: 'AFEEEE', palevioletred: 'DB7093',
  papayawhip: 'FFEFD5', peachpuff: 'FFDAB9', peru: 'CD853F', pink: 'FFC0CB', plum: 'DDA0DD', powderblue: 'B0E0E6',
  purple: '800080', red: 'FF0000', rosybrown: 'BC8F8F', royalblue: '4169E1', saddlebrown: '8B4513', salmon: 'FA8072',
  sandybrown: 'F4A460', seagreen: '2E8B57', seashell: 'FFF5EE', sienna: 'A0522D', silver: 'C0C0C0', skyblue: '87CEEB',
  slateblue: '6A5ACD', slategray: '708090', slategrey: '708090', snow: 'FFFAFA', springgreen: '00FF7F',
  steelblue: '4682B4', tan: 'D2B48C', teal: '008080', thistle: 'D8BFD8', tomato: 'FF6347', turquoise: '40E0D0',
  violet: 'EE82EE', wheat: 'F5DEB3', white: 'FFFFFF', whitesmoke: 'F5F5F5', yellow: 'FFFF00', yellowgreen: '9ACD32',
}
