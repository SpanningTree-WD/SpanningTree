import { inflateSync } from 'fflate'

/**
 * Lazy zip reader: indexes the central directory once and inflates an entry
 * only when it is first requested. Large media stays compressed (or as a
 * zero-copy view for stored entries) until a slide actually needs it, which
 * keeps memory use low on phones.
 */
export class ZipIndex {
  private entries = new Map<string, { method: number; offset: number; compSize: number; size: number }>()
  private cache = new Map<string, Uint8Array>()

  constructor(private data: Uint8Array) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
    const eocd = findEocd(data, view)
    if (eocd < 0) throw new Error('not a zip file')
    let count = view.getUint16(eocd + 10, true)
    let cdOffset = view.getUint32(eocd + 16, true)
    if (cdOffset === 0xffffffff || count === 0xffff) {
      // ZIP64 end of central directory locator sits just before the EOCD
      const loc = eocd - 20
      if (loc >= 0 && view.getUint32(loc, true) === 0x07064b50) {
        const z64 = Number(view.getBigUint64(loc + 8, true))
        count = Number(view.getBigUint64(z64 + 32, true))
        cdOffset = Number(view.getBigUint64(z64 + 48, true))
      }
    }
    const utf8 = new TextDecoder('utf-8')
    let p = cdOffset
    for (let i = 0; i < count && p + 46 <= data.length; i++) {
      if (view.getUint32(p, true) !== 0x02014b50) break
      const method = view.getUint16(p + 10, true)
      let compSize = view.getUint32(p + 20, true)
      let size = view.getUint32(p + 24, true)
      const nameLen = view.getUint16(p + 28, true)
      const extraLen = view.getUint16(p + 30, true)
      const commentLen = view.getUint16(p + 32, true)
      let local = view.getUint32(p + 42, true)
      const name = utf8.decode(data.subarray(p + 46, p + 46 + nameLen))
      // ZIP64 extra field
      let e = p + 46 + nameLen
      const eEnd = e + extraLen
      while (e + 4 <= eEnd) {
        const id = view.getUint16(e, true)
        const len = view.getUint16(e + 2, true)
        if (id === 1) {
          let q = e + 4
          if (size === 0xffffffff) { size = Number(view.getBigUint64(q, true)); q += 8 }
          if (compSize === 0xffffffff) { compSize = Number(view.getBigUint64(q, true)); q += 8 }
          if (local === 0xffffffff) { local = Number(view.getBigUint64(q, true)) }
        }
        e += 4 + len
      }
      if (!name.endsWith('/')) {
        const lNameLen = view.getUint16(local + 26, true)
        const lExtraLen = view.getUint16(local + 28, true)
        this.entries.set(name.replace(/^\/+/, ''), { method, offset: local + 30 + lNameLen + lExtraLen, compSize, size })
      }
      p += 46 + nameLen + extraLen + commentLen
    }
  }

  names(): string[] {
    return [...this.entries.keys()]
  }

  has(name: string) {
    return this.entries.has(name)
  }

  get(name: string): Uint8Array | undefined {
    const hit = this.cache.get(name)
    if (hit) return hit
    const e = this.entries.get(name)
    if (!e) return undefined
    const raw = this.data.subarray(e.offset, e.offset + e.compSize)
    let out: Uint8Array
    if (e.method === 0) out = raw
    else if (e.method === 8) out = inflateSync(raw, { out: new Uint8Array(e.size) })
    else throw new Error(`unsupported zip compression method ${e.method} for ${name}`)
    // Media is cached by the caller as object URLs; only cache small parts here.
    if (e.size < 4 * 1024 * 1024) this.cache.set(name, out)
    return out
  }

  sizeOf(name: string) {
    return this.entries.get(name)?.size ?? 0
  }

  get totalSize() {
    let s = 0
    for (const e of this.entries.values()) s += e.size
    return s
  }
}

function findEocd(data: Uint8Array, view: DataView): number {
  const min = Math.max(0, data.length - 65557)
  for (let i = data.length - 22; i >= min; i--) {
    if (view.getUint32(i, true) === 0x06054b50) return i
  }
  return -1
}
