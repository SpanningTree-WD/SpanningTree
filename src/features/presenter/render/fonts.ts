/**
 * Fonts for the presenter. Every font file is served from this site:
 * PowerPoint fonts are mapped to metric-compatible open fonts bundled through
 * Fontsource (so line breaks match PowerPoint), and fonts embedded in the deck
 * are decoded and registered with the FontFace API. System fonts are never
 * relied on, so a deck looks the same on every phone.
 */
import '@fontsource/carlito/400.css'
import '@fontsource/carlito/400-italic.css'
import '@fontsource/carlito/700.css'
import '@fontsource/carlito/700-italic.css'
import '@fontsource/caladea/400.css'
import '@fontsource/caladea/400-italic.css'
import '@fontsource/caladea/700.css'
import '@fontsource/caladea/700-italic.css'
import '@fontsource/arimo/400.css'
import '@fontsource/arimo/400-italic.css'
import '@fontsource/arimo/700.css'
import '@fontsource/arimo/700-italic.css'
import '@fontsource/tinos/400.css'
import '@fontsource/tinos/400-italic.css'
import '@fontsource/tinos/700.css'
import '@fontsource/tinos/700-italic.css'
import '@fontsource/cousine/400.css'
import '@fontsource/cousine/700.css'
import '@fontsource/gelasio/400.css'
import '@fontsource/gelasio/700.css'
import '@fontsource/noto-sans/400.css'
import '@fontsource/noto-sans/400-italic.css'
import '@fontsource/noto-sans/700.css'
import '@fontsource/noto-sans-kr/400.css'
import '@fontsource/noto-sans-kr/700.css'
import '@fontsource/noto-sans-kr/800.css'
import '@fontsource/noto-serif-kr/400.css'
import '@fontsource/noto-serif-kr/700.css'
import '@fontsource/nanum-gothic/400.css'
import '@fontsource/nanum-gothic/700.css'
import '@fontsource/nanum-myeongjo/400.css'
import '@fontsource/nanum-myeongjo/700.css'
import '@fontsource/ibm-plex-sans-kr/400.css'
import '@fontsource/ibm-plex-sans-kr/700.css'

import type { DeckModel, EmbeddedFont, RunProps, SlideElement, SlideModel, TextBody } from '../engine/model'
import type { MediaStore } from './media'

interface Mapping {
  family: string
  /** force a weight, e.g. for headline fonts that are bold by design */
  weight?: number
}

const SANS: Mapping = { family: 'Noto Sans' }
const KR_SANS: Mapping = { family: 'Noto Sans KR' }
const KR_SERIF: Mapping = { family: 'Noto Serif KR' }

/** PowerPoint / Office / Korean system fonts → bundled open fonts. Lower-case keys. */
const MAP: Record<string, Mapping> = {
  calibri: { family: 'Carlito' },
  'calibri light': { family: 'Carlito' },
  carlito: { family: 'Carlito' },
  cambria: { family: 'Caladea' },
  'cambria math': { family: 'Caladea' },
  caladea: { family: 'Caladea' },
  arial: { family: 'Arimo' },
  'arial mt': { family: 'Arimo' },
  'arial narrow': { family: 'Arimo' },
  'arial black': { family: 'Arimo', weight: 700 },
  helvetica: { family: 'Arimo' },
  'helvetica neue': { family: 'Arimo' },
  'liberation sans': { family: 'Arimo' },
  arimo: { family: 'Arimo' },
  'times new roman': { family: 'Tinos' },
  times: { family: 'Tinos' },
  'liberation serif': { family: 'Tinos' },
  tinos: { family: 'Tinos' },
  'courier new': { family: 'Cousine' },
  courier: { family: 'Cousine' },
  consolas: { family: 'Cousine' },
  'liberation mono': { family: 'Cousine' },
  cousine: { family: 'Cousine' },
  georgia: { family: 'Gelasio' },
  gelasio: { family: 'Gelasio' },
  'segoe ui': SANS,
  'segoe ui light': SANS,
  'segoe ui semibold': { family: 'Noto Sans', weight: 700 },
  verdana: SANS,
  tahoma: SANS,
  'trebuchet ms': SANS,
  'century gothic': SANS,
  'gill sans': SANS,
  'gill sans mt': SANS,
  'open sans': SANS,
  roboto: SANS,
  inter: SANS,
  'noto sans': SANS,
  'franklin gothic': SANS,
  'franklin gothic book': SANS,
  garamond: { family: 'Gelasio' },
  'book antiqua': { family: 'Tinos' },
  'palatino linotype': { family: 'Tinos' },
  // Korean
  '맑은 고딕': KR_SANS,
  'malgun gothic': KR_SANS,
  'noto sans kr': KR_SANS,
  'noto sans cjk kr': KR_SANS,
  'apple sd gothic neo': KR_SANS,
  'apple sd 산돌고딕 neo': KR_SANS,
  pretendard: KR_SANS,
  'spoqa han sans': KR_SANS,
  'spoqa han sans neo': KR_SANS,
  '굴림': { family: 'Nanum Gothic' },
  gulim: { family: 'Nanum Gothic' },
  '굴림체': { family: 'Nanum Gothic' },
  '돋움': { family: 'Nanum Gothic' },
  dotum: { family: 'Nanum Gothic' },
  '돋움체': { family: 'Nanum Gothic' },
  '나눔고딕': { family: 'Nanum Gothic' },
  'nanumgothic': { family: 'Nanum Gothic' },
  'nanum gothic': { family: 'Nanum Gothic' },
  '나눔스퀘어': { family: 'Nanum Gothic', weight: 700 },
  '나눔스퀘어라운드': { family: 'Nanum Gothic' },
  '나눔바른고딕': { family: 'Nanum Gothic' },
  '바탕': { family: 'Nanum Myeongjo' },
  batang: { family: 'Nanum Myeongjo' },
  '바탕체': { family: 'Nanum Myeongjo' },
  '궁서': { family: 'Nanum Myeongjo' },
  gungsuh: { family: 'Nanum Myeongjo' },
  '나눔명조': { family: 'Nanum Myeongjo' },
  'nanummyeongjo': { family: 'Nanum Myeongjo' },
  'nanum myeongjo': { family: 'Nanum Myeongjo' },
  'noto serif kr': KR_SERIF,
  'hy헤드라인m': { family: 'Noto Sans KR', weight: 800 },
  'hyheadline-medium': { family: 'Noto Sans KR', weight: 800 },
  'hy견고딕': { family: 'Noto Sans KR', weight: 800 },
  'hy그래픽': KR_SANS,
  'hy중고딕': KR_SANS,
  'hy신명조': KR_SERIF,
  'hy견명조': { family: 'Noto Serif KR', weight: 700 },
  '함초롬돋움': KR_SANS,
  '함초롬바탕': KR_SERIF,
  'ibm plex sans kr': { family: 'IBM Plex Sans KR' },
  'ibm plex sans': { family: 'IBM Plex Sans KR' },
}

/** Families registered from fonts embedded in the open deck: typeface → family */
const embedded = new Map<string, string>()

function isKorean(name: string) {
  return /[가-힣]/.test(name)
}

export function mapFont(name: string | undefined): Mapping | undefined {
  if (!name) return undefined
  const emb = embedded.get(name.toLowerCase())
  if (emb) return { family: emb }
  const key = name.toLowerCase().trim()
  const hit = MAP[key]
  if (hit) return hit
  if (isKorean(name)) return /명조|바탕|궁서|serif/i.test(name) ? KR_SERIF : KR_SANS
  if (/serif|roman|book|antiqua|garamond|minion|baskerville/i.test(name) && !/sans/i.test(name)) return { family: 'Tinos' }
  if (/mono|code|courier/i.test(name)) return { family: 'Cousine' }
  return undefined
}

const quote = (f: string) => `"${f.replace(/"/g, '')}"`

/** CSS font-family stack for a run: latin face, then East Asian face, then bundled fallbacks. */
export function fontStack(props: Pick<RunProps, 'font'>): { family: string; weight?: number } {
  const latin = mapFont(props.font.latin)
  const ea = mapFont(props.font.ea)
  const fams: string[] = []
  if (latin) fams.push(latin.family)
  if (ea && ea.family !== latin?.family) fams.push(ea.family)
  fams.push('Carlito', 'Noto Sans KR', 'Noto Sans')
  const unique = [...new Set(fams)]
  return { family: unique.map(quote).join(', ') + ', sans-serif', weight: latin?.weight ?? ea?.weight }
}

// ---------- embedded fonts (EOT inside .fntdata) ----------

/**
 * Extracts TrueType data from an Embedded OpenType blob.
 * Handles plain and XOR-obfuscated EOT; MicroType Express compressed fonts
 * are not supported and fall back to the mapped open font.
 */
export function eotToTtf(bytes: Uint8Array): Uint8Array | undefined {
  if (bytes.length < 82) return undefined
  // a plain TrueType/OpenType file stored as .fntdata (Google Slides exports)
  const sig = (bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]
  if (sig === 0x00010000 || sig === 0x4f54544f || sig === 0x74727565) return bytes
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const eotSize = v.getUint32(0, true)
  const fontDataSize = v.getUint32(4, true)
  const version = v.getUint32(8, true)
  const flags = v.getUint32(12, true)
  const magic = v.getUint16(34, true)
  if (magic !== 0x504c || eotSize > bytes.length + 16) return undefined
  if (flags & 0x4) return undefined // MTX compressed
  // the font data sits at the end of the header; its size is known
  const start = eotSize - fontDataSize
  if (start < 0 || version < 0x00010000) return undefined
  const data = bytes.slice(start, start + fontDataSize)
  if (flags & 0x10000000) for (let i = 0; i < data.length; i++) data[i] ^= 0x50
  return data
}

export async function registerEmbeddedFonts(deck: DeckModel, media: MediaStore): Promise<string[]> {
  const unsupported: string[] = []
  if (typeof FontFace === 'undefined') return unsupported
  const byFace = new Map<string, EmbeddedFont[]>()
  for (const f of deck.embeddedFonts) byFace.set(f.typeface, [...(byFace.get(f.typeface) ?? []), f])
  for (const [typeface, faces] of byFace) {
    const family = `ppt-embedded-${typeface.replace(/[^\w-]/g, '_')}`
    let any = false
    for (const face of faces) {
      const raw = media.bytes(face.src)
      const ttf = raw && eotToTtf(raw)
      if (!ttf) continue
      try {
        const ff = new FontFace(family, ttf.slice().buffer as ArrayBuffer, {
          weight: face.style.startsWith('bold') ? '700' : '400',
          style: face.style.toLowerCase().includes('italic') ? 'italic' : 'normal',
        })
        await ff.load()
        document.fonts.add(ff)
        any = true
      } catch {
        // damaged font data: keep the mapped fallback
      }
    }
    if (any) embedded.set(typeface.toLowerCase(), family)
    else unsupported.push(typeface)
  }
  return unsupported
}

// ---------- loading ----------

function textOf(body: TextBody | undefined, acc: Map<string, Set<string>>, fontScale = 1) {
  for (const p of body?.paragraphs ?? []) {
    for (const r of p.runs) {
      if (r.kind === 'break') continue
      const { family, weight } = fontStack(r.props)
      const w = weight ?? (r.props.bold ? 700 : 400)
      const key = `${r.props.italic ? 'italic ' : ''}${w} ${Math.round(r.props.size * fontScale) || 12}px ${family}`
      const set = acc.get(key) ?? new Set<string>()
      for (const ch of r.text) set.add(ch)
      acc.set(key, set)
    }
    if (p.bullet.type === 'char' || p.bullet.type === 'num') {
      const key = `400 16px ${fontStack({ font: { latin: p.bullet.font } }).family}`
      const set = acc.get(key) ?? new Set<string>()
      for (const ch of p.bullet.type === 'char' ? p.bullet.char : p.bullet.text) set.add(ch)
      acc.set(key, set)
    }
  }
}

function collect(elements: SlideElement[], acc: Map<string, Set<string>>) {
  for (const el of elements) {
    if (el.kind === 'shape') textOf(el.text, acc, el.text?.autofit.fontScale)
    else if (el.kind === 'group') collect(el.children, acc)
    else if (el.kind === 'table') for (const r of el.rows) for (const c of r.cells) textOf(c.text, acc)
    else if (el.kind === 'chart') textOf(el.chart.title, acc)
  }
}

const loaded = new Set<string>()

/** Resolves once every glyph a slide needs is available (or after a timeout). */
export async function ensureSlideFonts(slide: SlideModel, timeoutMs = 4000): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  const acc = new Map<string, Set<string>>()
  collect(slide.elements, acc)
  const jobs: Promise<unknown>[] = []
  for (const [font, chars] of acc) {
    const text = [...chars].join('')
    const key = font + text
    if (loaded.has(key) || !text.trim()) continue
    jobs.push(document.fonts.load(font, text).then(() => loaded.add(key), () => undefined))
  }
  if (!jobs.length) return
  await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, timeoutMs))])
}
