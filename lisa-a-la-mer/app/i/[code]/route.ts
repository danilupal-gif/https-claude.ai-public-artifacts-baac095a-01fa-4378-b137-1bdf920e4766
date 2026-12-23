import { NextResponse } from 'next/server'
import { siteUrl } from '@/lib/env'
import { clientIpHash, startGuestSession } from '@/lib/session'
import { admin } from '@/lib/supabase'

// Link previewers (iMessage, WhatsApp) fetch this too; they just follow the
// redirect and see the public card, because they don't keep the cookie.
export async function GET(_: Request, ctx: RouteContext<'/i/[code]'>) {
  const { code } = await ctx.params
  const db = admin()
  const { data: id } = await db.rpc('redeem_code', { p_code: code.slice(0, 60), p_ip_hash: await clientIpHash() })
  if (!id) return NextResponse.redirect(`${siteUrl()}/?link=invalid`)
  const { data: guest } = await db.from('guests').select('id, invite_code').eq('id', id).single()
  await startGuestSession(guest!)
  return NextResponse.redirect(`${siteUrl()}/`)
}
