import 'server-only'
import { admin } from './supabase'

export const BUCKET = 'private'
export const MAX_BYTES = 50 * 1024 * 1024
export const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov',
  'audio/mpeg': 'mp3', 'audio/mp4': 'm4a',
}
export const isImage = (m: string) => m.startsWith('image/')
export const isVideo = (m: string) => m.startsWith('video/')

export async function signUpload(path: string) {
  const { data, error } = await admin().storage.from(BUCKET).createSignedUploadUrl(path)
  if (error) throw new Error(error.message)
  return data.signedUrl
}

export async function signView(path: string, seconds = 3600) {
  const { data, error } = await admin().storage.from(BUCKET).createSignedUrl(path, seconds)
  if (error) throw new Error(error.message)
  return data.signedUrl
}

export async function removeFiles(paths: string[]) {
  if (paths.length) await admin().storage.from(BUCKET).remove(paths)
}

/** What the bytes say the file is, regardless of its name or declared type. */
export function sniff(b: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to))
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  if (ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12)
    if (brand === 'qt  ') return 'video/quicktime'
    if (brand.startsWith('M4A')) return 'audio/mp4'
    return /^(heic|heix|mif1|avif)$/.test(brand) ? null : 'video/mp4'
  }
  if (ascii(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'audio/mpeg'
  return null
}

/** Confirms the upload landed and its contents match what was promised. Deletes it otherwise. */
export async function verifyUpload(path: string, mime: string): Promise<boolean> {
  const res = await fetch(await signView(path, 60), { headers: { Range: 'bytes=0-63' }, cache: 'no-store' })
  const reader = res.ok ? res.body?.getReader() : undefined
  const first = (await reader?.read())?.value
  // Not awaited: Next.js tees response bodies, and cancelling one branch waits on the other forever.
  void reader?.cancel().catch(() => {})
  const actual = first ? sniff(first) : null
  // Phones label the same video container either way.
  const ok = !!actual && (actual === mime || (isVideo(actual) && isVideo(mime)))
  if (!ok && res.ok) await removeFiles([path])
  return ok
}
