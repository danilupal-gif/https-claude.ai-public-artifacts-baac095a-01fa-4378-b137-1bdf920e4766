import 'server-only'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { required } from './env'
import { admin, hostClient } from './supabase'
import type { Guest } from './types'

const COOKIE = 'lalm_guest'

// The signature covers the invitation code, so giving a guest a new code
// instantly signs out anyone using the old link.
const sign = (id: string, code: string) => createHmac('sha256', required('SESSION_SECRET')).update(`${id}:${code}`).digest('base64url')

export async function startGuestSession(guest: Pick<Guest, 'id' | 'invite_code'>) {
  ;(await cookies()).set(COOKIE, `${guest.id}.${sign(guest.id, guest.invite_code)}`, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 400,
    secure: required('SITE_URL').startsWith('https://'),
  })
}

export async function endGuestSession() {
  ;(await cookies()).delete(COOKIE)
}

export const getGuest = cache(async (): Promise<Guest | null> => {
  const raw = (await cookies()).get(COOKIE)?.value
  const [id, sig] = raw?.split('.') ?? []
  if (!id || !sig || !/^[0-9a-f-]{36}$/.test(id)) return null
  const { data, error } = await admin().from('guests').select('*').eq('id', id).maybeSingle<Guest>()
  if (error) throw new Error(error.message)
  if (!data) return null
  const a = Buffer.from(sig)
  const b = Buffer.from(sign(data.id, data.invite_code))
  return a.length === b.length && timingSafeEqual(a, b) ? data : null
})

export interface Host { user_id: string; display_name: string; role: 'honoree' | 'organizer' }

export const getHost = cache(async (): Promise<Host | null> => {
  const db = await hostClient()
  const { data } = await db.auth.getUser() // verified with Supabase, not just decoded
  if (!data.user) return null
  const { data: host } = await db.from('hosts').select('user_id, display_name, role').eq('user_id', data.user.id).maybeSingle<Host>()
  return host
})

/** For pages. */
export async function requireHost(next = '/host'): Promise<Host> {
  const host = await getHost()
  if (!host) redirect(`/host/login?next=${encodeURIComponent(next)}`)
  return host
}

export async function clientIpHash(): Promise<string> {
  const h = await headers()
  const ip = h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
  return createHash('sha256').update(`${required('SESSION_SECRET')}:${ip}`).digest('hex')
}
