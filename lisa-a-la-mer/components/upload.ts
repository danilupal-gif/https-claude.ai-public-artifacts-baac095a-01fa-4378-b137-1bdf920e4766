'use client'

import { beginUpload, finishUpload } from '@/app/actions'

export const ACCEPT_IMAGES = 'image/jpeg,image/png,image/webp'
export const ACCEPT_MEDIA = `${ACCEPT_IMAGES},video/mp4,video/quicktime`

/** Re-encodes a photo before it leaves the phone: smaller, upright, and with location data stripped out. */
async function preparePhoto(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, 2560 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/jpeg', 0.9))
}

export function put(url: string, body: Blob, mime: string, onProgress: (f: number) => void) {
  return new Promise<void>((ok, no) => {
    const x = new XMLHttpRequest()
    x.open('PUT', url)
    x.setRequestHeader('Content-Type', mime)
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    x.onload = () => (x.status < 300 ? ok() : no(new Error(`Upload failed (${x.status})`)))
    x.onerror = () => no(new Error('Connection lost'))
    x.send(body)
  })
}

export async function uploadMedia(file: File, purpose: 'gallery' | 'letter', caption: string, onProgress: (f: number) => void): Promise<{ id: string } | { error: string }> {
  try {
    let body: Blob = file
    let mime = file.type
    if (file.type.startsWith('image/')) {
      try { body = await preparePhoto(file); mime = 'image/jpeg' } catch { return { error: `${file.name} isn’t a photo this browser can open. Try a JPEG or PNG.` } }
    }
    const start = await beginUpload({ purpose, mime: mime as 'image/jpeg', size: body.size, caption })
    if (!start.ok) return { error: start.error }
    await put(start.data!.url, body, mime, onProgress)
    const end = await finishUpload(start.data!.id)
    return end.ok ? { id: start.data!.id } : { error: end.error }
  } catch {
    return { error: 'The upload was interrupted. Check your connection and try again.' }
  }
}
