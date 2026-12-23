import { denied, viewer } from '@/lib/access'
import { signView } from '@/lib/media'
import { admin } from '@/lib/supabase'
import type { Media } from '@/lib/types'

/** Redirects to a short-lived private URL for anyone allowed to see this item. */
export async function GET(_: Request, ctx: RouteContext<'/api/media/[id]'>) {
  const v = await viewer()
  if (!v) return denied()
  const { id } = await ctx.params
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 })
  const { data: m } = await admin().from('media').select('*').eq('id', id).neq('status', 'uploading').maybeSingle<Media>()
  const allowed = m && (v.host || m.guest_id === v.guest?.id || (m.purpose === 'gallery' && m.status === 'approved'))
  if (!allowed) return new Response('Not found', { status: 404 })
  return new Response(null, { status: 302, headers: { Location: await signView(m.path, 3600), 'Cache-Control': 'private, max-age=1800' } })
}
