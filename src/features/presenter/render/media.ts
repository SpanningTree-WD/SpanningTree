import type { MediaRef } from '../engine/model'
import type { OpcPackage } from '../engine/package'

/**
 * Serves images, video, audio and fonts straight out of the deck file as
 * object URLs. Nothing a deck references is ever fetched from another host.
 */
export class MediaStore {
  private urls = new Map<string, string>()
  private sizes = new Map<string, { w: number; h: number } | null>()
  private keyed = new Map<string, Promise<string>>()

  constructor(private pkg: OpcPackage) {}

  bytes(ref: MediaRef): Uint8Array | undefined {
    return this.pkg.bytes(ref.part)
  }

  url(ref: MediaRef | undefined): string | undefined {
    if (!ref) return undefined
    const hit = this.urls.get(ref.part)
    if (hit) return hit
    const bytes = this.pkg.bytes(ref.part)
    if (!bytes) return undefined
    const type = sniffType(bytes) ?? ref.contentType
    const url = URL.createObjectURL(new Blob([bytes.slice().buffer as ArrayBuffer], { type }))
    this.urls.set(ref.part, url)
    return url
  }

  /** Whether the browser can display this image format at all. */
  displayable(ref: MediaRef | undefined): boolean {
    if (!ref) return false
    const bytes = this.pkg.bytes(ref.part)
    if (!bytes) return false
    const type = sniffType(bytes) ?? ref.contentType
    return !/x-emf|x-wmf|emf|wmf|tiff/.test(type)
  }

  /** Natural image size in pixels, read from the file header. */
  imageSize(ref: MediaRef): { w: number; h: number } | undefined {
    if (this.sizes.has(ref.part)) return this.sizes.get(ref.part) ?? undefined
    const b = this.pkg.bytes(ref.part)
    const size = b ? readImageSize(b) : undefined
    this.sizes.set(ref.part, size ?? null)
    return size
  }

  /** Image with one color made transparent (PowerPoint "Set Transparent Color"). */
  colorKeyed(ref: MediaRef, color: string): Promise<string> {
    const key = `${ref.part}|${color}`
    const hit = this.keyed.get(key)
    if (hit) return hit
    const job = new Promise<string>((resolve) => {
      const src = this.url(ref)
      if (!src) return resolve('')
      const img = new Image()
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas')
          canvas.width = img.naturalWidth
          canvas.height = img.naturalHeight
          const g = canvas.getContext('2d')!
          g.drawImage(img, 0, 0)
          const data = g.getImageData(0, 0, canvas.width, canvas.height)
          const m = /(\d+),\s*(\d+),\s*(\d+)/.exec(color)
          const [r, gg, b] = m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [255, 255, 255]
          const px = data.data
          for (let i = 0; i < px.length; i += 4) {
            if (Math.abs(px[i] - r) < 12 && Math.abs(px[i + 1] - gg) < 12 && Math.abs(px[i + 2] - b) < 12) px[i + 3] = 0
          }
          g.putImageData(data, 0, 0)
          canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : src), 'image/png')
        } catch {
          resolve(src)
        }
      }
      img.onerror = () => resolve(src)
      img.src = src
    })
    this.keyed.set(key, job)
    return job
  }

  dispose() {
    for (const url of this.urls.values()) URL.revokeObjectURL(url)
    this.urls.clear()
    for (const p of this.keyed.values()) p.then((u) => u.startsWith('blob:') && URL.revokeObjectURL(u))
    this.keyed.clear()
  }
}

function sniffType(b: Uint8Array): string | undefined {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg'
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif'
  if (b[0] === 0x42 && b[1] === 0x4d) return 'image/bmp'
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57) return 'image/webp'
  if (b[0] === 0x01 && b[1] === 0 && b[2] === 0 && b[3] === 0 && b[40] === 0x20 && b[41] === 0x45) return 'image/x-emf'
  if ((b[0] === 0xd7 && b[1] === 0xcd) || (b[0] === 0x01 && b[1] === 0 && b[2] === 0x09)) return 'image/x-wmf'
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 0x2a)) return 'image/tiff'
  const head = new TextDecoder().decode(b.subarray(0, Math.min(256, b.length)))
  if (/<svg[\s>]/i.test(head) || head.startsWith('<?xml') && /svg/i.test(head)) return 'image/svg+xml'
  return undefined
}

function readImageSize(b: Uint8Array): { w: number; h: number } | undefined {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  if (b[0] === 0x89 && b[1] === 0x50 && b.length > 24) return { w: v.getUint32(16), h: v.getUint32(20) }
  if (b[0] === 0x47 && b[1] === 0x49 && b.length > 10) return { w: v.getUint16(6, true), h: v.getUint16(8, true) }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue }
      const marker = b[i + 1]
      const len = v.getUint16(i + 2)
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { w: v.getUint16(i + 7), h: v.getUint16(i + 5) }
      i += 2 + len
    }
  }
  return undefined
}
