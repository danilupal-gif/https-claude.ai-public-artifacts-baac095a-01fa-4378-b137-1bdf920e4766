// Runs against a local Supabase only (supabase start). Skipped anywhere else,
// because it creates and deletes guests.
import { existsSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const local = /^http:\/\/(127\.0\.0\.1|localhost):/.test(url)
const opts = { auth: { persistSession: false } }

describe.skipIf(!local)('database rules', () => {
  const db = createClient(url || 'http://x', process.env.SUPABASE_SECRET_KEY ?? 'x', opts)
  const anon = createClient(url || 'http://x', process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'x', opts)
  const stranger = createClient(url || 'http://x', process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'x', opts)
  const host = createClient(url || 'http://x', process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'x', opts)
  const users: string[] = []
  let before: Record<string, unknown>
  const event = async (v: object) => { const { error } = await db.from('event').update(v).eq('id', 1); if (error) throw error }
  const invite = async (n: number) => {
    const { data, error } = await db.from('guests').insert(Array.from({ length: n }, (_, i) => ({ full_name: `zz-test ${i}` }))).select('id, invite_code')
    if (error) throw error
    return data
  }
  const rsvp = (id: string, yes = true, extra: object = {}) => db.rpc('submit_rsvp', { p_guest: id, p_attending: yes, p_name: 'zz-test guest', p_email: `${id}@test.example`, p_phone: '3055550100', p_dietary: '', p_song: '', p_message: '', ...extra })
  const status = async (id: string) => (await db.from('guests').select('*').eq('id', id).single()).data!
  const clean = () => db.from('guests').delete().like('full_name', 'zz-test%')

  beforeAll(async () => {
    before = (await db.from('event').select('*').single()).data!
    for (const [client, email, isHost] of [[stranger, 'zz-stranger@test.example', false], [host, 'zz-host@test.example', true]] as const) {
      const { data, error } = await db.auth.admin.createUser({ email, password: 'zz-password-1', email_confirm: true })
      if (error) throw error
      users.push(data.user.id)
      if (isHost) await db.from('hosts').insert({ user_id: data.user.id, display_name: 'zz' })
      await client.auth.signInWithPassword({ email, password: 'zz-password-1' })
    }
  })
  beforeEach(async () => {
    await clean()
    if ((await db.from('guests').select('id')).data!.length) throw new Error('These tests need an empty guest list. Reset the local database first.')
    await event({ event_date: '2030-01-10', arrival_time: '12:30', departure_time: '13:00', return_time: '18:00', rsvp_deadline: '2030-01-02', address_line1: 'x', date_confirmed: true, published: true, passenger_limit: 13, reserved_spots: 1, auto_approve: false })
  })
  afterAll(async () => {
    await clean()
    await db.from('code_attempts').delete().eq('ip_hash', 'zz')
    for (const id of users) await db.auth.admin.deleteUser(id)
    if (before) { const { id: _, updated_at: __, ...rest } = before; await event(rest) }
  })

  it('never overfills the yacht, even when 20 guests answer at the same instant', async () => {
    const guests = await invite(20)
    const results = await Promise.all(guests.map((g) => rsvp(g.id)))
    expect(results.every((r) => !r.error)).toBe(true)
    expect(results.filter((r) => r.data === 'requested')).toHaveLength(12) // 13 minus Lisa
    expect(results.filter((r) => r.data === 'waitlisted')).toHaveLength(8)
    const waiting = guests[results.findIndex((r) => r.data === 'waitlisted')]
    const { error } = await host.from('guests').update({ rsvp_status: 'confirmed' }).eq('id', waiting.id)
    expect(error?.message).toContain('CAPACITY_FULL') // the host can't squeeze anyone in either
  }, 20_000)

  it('gives an open seat to the waitlist before a newcomer', async () => {
    await event({ passenger_limit: 2 })
    const [a, b, c] = await invite(3)
    expect([(await rsvp(a.id)).data, (await rsvp(b.id)).data]).toEqual(['requested', 'waitlisted'])
    await rsvp(a.id, false)
    expect((await rsvp(c.id)).data).toBe('waitlisted')
    await host.from('guests').update({ rsvp_status: 'confirmed' }).eq('id', b.id)
    expect(await status(b.id)).toMatchObject({ rsvp_status: 'confirmed', waitlisted_at: null })
  })

  it('will not lower the limit below seats already held', async () => {
    const gs = await invite(3)
    for (const g of gs) await rsvp(g.id)
    expect((await host.from('event').update({ passenger_limit: 3 }).eq('id', 1)).error?.message).toContain('LIMIT_BELOW_HELD')
    expect((await host.from('event').update({ passenger_limit: 4 }).eq('id', 1)).error).toBeNull()
  })

  it('issues a pass number only on confirmation and revokes it afterwards', async () => {
    const [g] = await invite(1)
    await rsvp(g.id)
    expect((await status(g.id)).confirmation_no).toBeNull()
    await host.from('guests').update({ rsvp_status: 'confirmed' }).eq('id', g.id)
    expect((await status(g.id)).confirmation_no).toMatch(/^LALM-[A-Z2-9]{5}$/)
    await rsvp(g.id, false)
    expect((await status(g.id)).confirmation_no).toBeNull()
  })

  it('keeps one RSVP per guest however many times they answer', async () => {
    const [g, other] = await invite(2)
    await rsvp(g.id, true, { p_song: 'One', p_message: 'Hi' })
    await rsvp(g.id, true, { p_song: 'Two', p_message: 'Hello' })
    expect((await db.from('songs').select('title').eq('guest_id', g.id)).data).toEqual([{ title: 'Two' }])
    expect((await db.from('messages').select('body').eq('guest_id', g.id)).data).toEqual([{ body: 'Hello' }])
    expect((await rsvp(other.id, true, { p_email: `${g.id}@TEST.example` })).error?.message).toContain('guests_email_unique')
  })

  it('closes after the deadline and while unpublished', async () => {
    const [g] = await invite(1)
    await event({ rsvp_deadline: '2026-01-02' })
    expect((await rsvp(g.id)).error?.message).toContain('RSVP_CLOSED')
    await event({ rsvp_deadline: '2030-01-02', published: false })
    expect((await rsvp(g.id)).error?.message).toContain('NOT_PUBLISHED')
  })

  it('refuses to publish with an unconfirmed date', async () => {
    await event({ published: false, date_confirmed: false })
    expect((await host.from('event').update({ published: true }).eq('id', 1)).error?.code).toBe('23514')
  })

  it('accepts a code typed sloppily and stops guessing', async () => {
    const [g] = await invite(1)
    const tidy = `${g.invite_code.slice(0, 5)}-${g.invite_code.slice(5)}`.toLowerCase()
    expect((await db.rpc('redeem_code', { p_code: tidy, p_ip_hash: 'zz' })).data).toBe(g.id)
    for (let i = 0; i < 10; i++) expect((await db.rpc('redeem_code', { p_code: 'NOPE', p_ip_hash: 'zz' })).data).toBeNull()
    expect((await db.rpc('redeem_code', { p_code: tidy, p_ip_hash: 'zz' })).error?.message).toContain('TOO_MANY_ATTEMPTS')
  })

  it('shows strangers nothing, signed in or not', async () => {
    const [g] = await invite(1)
    await rsvp(g.id, true, { p_message: 'secret' })
    for (const c of [anon, stranger]) {
      for (const t of ['event', 'guests', 'messages', 'songs', 'media', 'site_media', 'faqs', 'hosts', 'activity', 'reminders', 'code_attempts']) {
        expect((await c.from(t).select('*')).data ?? [], t).toEqual([])
      }
      expect((await c.rpc('submit_rsvp', { p_guest: g.id, p_attending: false, p_name: 'x', p_email: '', p_phone: '', p_dietary: '', p_song: '', p_message: '' })).error).not.toBeNull()
      expect((await c.rpc('redeem_code', { p_code: 'x', p_ip_hash: 'x' })).error).not.toBeNull()
      expect((await c.from('hosts').insert({ user_id: users[0], display_name: 'me' })).error).not.toBeNull()
      expect((await c.from('guests').update({ rsvp_status: 'confirmed' }).eq('id', g.id).select()).data ?? []).toEqual([])
      expect((await c.storage.from('private').list('site')).data ?? []).toEqual([])
      expect((await c.storage.from('private').upload('site/x.jpg', new Blob(['x'], { type: 'image/jpeg' }))).error).not.toBeNull()
    }
    expect((await status(g.id)).rsvp_status).toBe('requested')
    expect((await host.from('guests').select('id')).data).toHaveLength(1)
    expect((await host.from('hosts').insert({ user_id: users[0], display_name: 'me' })).error).not.toBeNull()
  })
})
