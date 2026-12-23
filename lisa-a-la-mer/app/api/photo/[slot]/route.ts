import sharp from 'sharp'
import { denied, viewer } from '@/lib/access'
import { getSiteMedia } from '@/lib/event'
import { BUCKET, isImage, signView } from '@/lib/media'
import { admin } from '@/lib/supabase'
import type { Slot } from '@/lib/types'

const WIDTHS = [480, 828, 1200, 1600]

/** Resizes and recompresses only. Pictures of people are never altered. */
export async function GET(req: Request, ctx: RouteContext<'/api/photo/[slot]'>) {
  if (!(await viewer())) return denied()
  const media = (await getSiteMedia())[(await ctx.params).slot as Slot]
  if (!media) return new Response('Not found', { status: 404 })
  if (!isImage(media.mime)) return Response.redirect(await signView(media.path), 302)

  const asked = Number(new URL(req.url).searchParams.get('w'))
  const width = WIDTHS.includes(asked) ? asked : 1200
  const { data, error } = await admin().storage.from(BUCKET).download(media.path)
  if (error) return new Response('Not found', { status: 404 })
  const out = await sharp(Buffer.from(await data.arrayBuffer())).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 84 }).toBuffer()
  return new Response(new Uint8Array(out), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=604800, immutable' } })
}
