export const UPLOAD_CHUNK_BYTES = 512 * 1024
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024
export const MAX_PDF_BYTES = 20 * 1024 * 1024
export const MAX_PPTX_BYTES = 50 * 1024 * 1024
export const PPTX_MEDIA_TYPE = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
/** Largest upload of each accepted type. */
export const maxUploadBytes = (mediaType: string) =>
  mediaType === PPTX_MEDIA_TYPE ? MAX_PPTX_BYTES : mediaType === 'application/pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES
export type UploadCollection = 'activities' | 'mathematics' | 'publications'
export type UploadConnection = 'connecting' | 'live' | 'cached' | 'error'
export type UploadState =
  'uploading' | 'queued' | 'processing' | 'committed' | 'complete' | 'cancelled' | 'failed'
export interface UploadRequest {
  uploadId: string
  ownerId: string
  collection: UploadCollection
  recordId: string
  fileName: string
  mediaType: string
  size: number
  sha256: string
  chunkCount: number
  state: UploadState
  publicConsent: true
  url?: string
  error?: string
  commit?: string
  // Read-only display timestamps, converted from Firestore in the service layer.
  createdAtMs?: number
  updatedAtMs?: number
}

/** A .pptx is a zip whose central directory names ppt/presentation.xml. */
function isPptx(bytes: Uint8Array) {
  if (bytes.length < 30 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 3 || bytes[3] !== 4) return false
  const tail = new TextDecoder('latin1').decode(bytes.subarray(Math.max(0, bytes.length - 65536 * 4)))
  return tail.includes('ppt/presentation.xml') && tail.includes('[Content_Types].xml')
}
export function fileExtension(bytes: Uint8Array): 'jpg' | 'png' | 'webp' | 'pdf' | 'pptx' | null {
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'jpg'
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return 'png'
  const prefix = new TextDecoder().decode(bytes.slice(0, 12))
  if (prefix.startsWith('RIFF') && prefix.slice(8) === 'WEBP') return 'webp'
  if (prefix.startsWith('%PDF-')) return 'pdf'
  if (isPptx(bytes)) return 'pptx'
  return null
}
export function validateUpload(bytes: Uint8Array, mediaType: string) {
  const extension = fileExtension(bytes)
  const types = {
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    pdf: 'application/pdf',
    pptx: PPTX_MEDIA_TYPE,
  }
  if (!extension || types[extension] !== mediaType)
    throw new Error('JPEG·PNG·WebP 이미지, PDF 또는 PowerPoint(.pptx) 파일만 올릴 수 있습니다.')
  if (!bytes.length || bytes.length > maxUploadBytes(mediaType))
    throw new Error('이미지는 8MB, PDF는 20MB, PowerPoint는 50MB까지 올릴 수 있습니다.')
  return extension
}
export const isUploadActive = (state: UploadState) => !['complete', 'failed'].includes(state)
export const isUploadUrl = (url?: string) =>
  Boolean(url && /^\/uploads\/[a-f0-9]{64}\.(jpg|png|webp|pdf|pptx)$/.test(url))
export const fileSizeLabel = (size: number) => size < 1024 ? `${size} B` : size < 1024 * 1024 ? `${(size / 1024).toFixed(1)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`
