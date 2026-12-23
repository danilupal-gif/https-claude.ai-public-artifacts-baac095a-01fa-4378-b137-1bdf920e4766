import { linkPreview } from '@/lib/graphics'

export const alt = 'Private invitation: Lisa à la Mer'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image() {
  return new Response(new Uint8Array(await linkPreview()), { headers: { 'Content-Type': contentType } })
}
