import { parseXml, children, type XNode } from './xml'
import { ZipIndex } from './zip'

/** One relationship from a `.rels` part, with its target resolved to an absolute part path. */
export interface Relationship {
  id: string
  type: string
  /** absolute part path without leading slash, e.g. `ppt/media/image1.png`; or the raw URL when external */
  target: string
  external: boolean
}

export class PackageError extends Error {}

/**
 * Read-only view of an OPC package (the zip container behind .pptx).
 * Every file the deck needs comes from here: the presenter never fetches
 * anything a deck references from another host.
 */
export class OpcPackage {
  private zip: ZipIndex
  private xmlCache = new Map<string, XNode | null>()
  private relsCache = new Map<string, Map<string, Relationship>>()
  private contentTypes = new Map<string, string>()
  private defaultTypes = new Map<string, string>()

  constructor(bytes: Uint8Array) {
    try {
      this.zip = new ZipIndex(bytes)
    } catch {
      throw new PackageError('This file is not a valid PowerPoint (.pptx) file.')
    }
    const ct = this.xml('[Content_Types].xml')
    if (!ct) throw new PackageError('This file is not a valid PowerPoint (.pptx) file.')
    for (const d of children(ct, 'ct:Default'))
      this.defaultTypes.set((d.a.Extension ?? '').toLowerCase(), d.a.ContentType ?? '')
    for (const o of children(ct, 'ct:Override'))
      this.contentTypes.set(normalize(o.a.PartName ?? ''), o.a.ContentType ?? '')
  }

  has(part: string) {
    return this.zip.has(normalize(part))
  }

  bytes(part: string): Uint8Array | undefined {
    return this.zip.get(normalize(part))
  }

  partNames(): string[] {
    return this.zip.names()
  }

  text(part: string): string | undefined {
    const b = this.bytes(part)
    if (!b) return undefined
    return decodeText(b)
  }

  xml(part: string): XNode | undefined {
    const key = normalize(part)
    if (this.xmlCache.has(key)) return this.xmlCache.get(key) ?? undefined
    const t = this.text(key)
    const node = t === undefined ? null : parseXml(t)
    this.xmlCache.set(key, node)
    return node ?? undefined
  }

  contentType(part: string): string {
    const key = normalize(part)
    const o = this.contentTypes.get(key)
    if (o) return o
    const ext = key.slice(key.lastIndexOf('.') + 1).toLowerCase()
    return this.defaultTypes.get(ext) ?? guessType(ext)
  }

  /** Relationships of a part, keyed by id. */
  rels(part: string): Map<string, Relationship> {
    const key = normalize(part)
    const cached = this.relsCache.get(key)
    if (cached) return cached
    const slash = key.lastIndexOf('/')
    const dir = slash < 0 ? '' : key.slice(0, slash)
    const name = key.slice(slash + 1)
    const relsPath = `${dir ? dir + '/' : ''}_rels/${name}.rels`
    const map = new Map<string, Relationship>()
    const root = this.xml(relsPath)
    for (const r of children(root, 'rel:Relationship')) {
      const external = r.a.TargetMode === 'External'
      const target = r.a.Target ?? ''
      map.set(r.a.Id ?? '', {
        id: r.a.Id ?? '',
        type: r.a.Type ?? '',
        external,
        target: external ? target : resolvePath(dir, target),
      })
    }
    this.relsCache.set(key, map)
    return map
  }

  rel(part: string, id: string | undefined): Relationship | undefined {
    if (!id) return undefined
    return this.rels(part).get(id)
  }

  relsOfType(part: string, typeSuffix: string): Relationship[] {
    return [...this.rels(part).values()].filter((r) => r.type.endsWith(typeSuffix))
  }

  /** Total uncompressed size of all parts. */
  get size() {
    return this.zip.totalSize
  }
}

function normalize(p: string) {
  return p.replace(/^\/+/, '')
}

export function resolvePath(dir: string, target: string): string {
  if (target.startsWith('/')) return normalize(target)
  const parts = dir ? dir.split('/') : []
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop()
    else if (seg !== '.' && seg !== '') parts.push(seg)
  }
  return parts.join('/')
}

function decodeText(b: Uint8Array): string {
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2))
  if (b.length >= 2 && b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2))
  return new TextDecoder('utf-8').decode(b)
}

function guessType(ext: string): string {
  return (
    {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      bmp: 'image/bmp',
      tif: 'image/tiff',
      tiff: 'image/tiff',
      svg: 'image/svg+xml',
      webp: 'image/webp',
      emf: 'image/x-emf',
      wmf: 'image/x-wmf',
      mp4: 'video/mp4',
      m4v: 'video/mp4',
      mov: 'video/quicktime',
      webm: 'video/webm',
      mp3: 'audio/mpeg',
      m4a: 'audio/mp4',
      wav: 'audio/wav',
      xml: 'application/xml',
    }[ext] ?? 'application/octet-stream'
  )
}

export const REL = {
  officeDocument: '/officeDocument',
  slide: '/slide',
  slideLayout: '/slideLayout',
  slideMaster: '/slideMaster',
  theme: '/theme',
  image: '/image',
  hyperlink: '/hyperlink',
  video: '/video',
  audio: '/audio',
  media: '/media',
  chart: '/chart',
  diagramDrawing: '/diagramDrawing',
  tableStyles: '/tableStyles',
  presProps: '/presProps',
  font: '/font',
  notesSlide: '/notesSlide',
} as const
