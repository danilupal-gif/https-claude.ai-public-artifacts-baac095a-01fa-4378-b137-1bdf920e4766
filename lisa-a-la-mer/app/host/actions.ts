'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getEventRow, ready } from '@/lib/event'
import { emailReady, smsReady } from '@/lib/env'
import { EXT, isImage, MAX_BYTES, removeFiles, signUpload, verifyUpload } from '@/lib/media'
import { inviteLink, sendEmail } from '@/lib/messaging'
import { deliverReminder } from '@/lib/reminders'
import { getHost } from '@/lib/session'
import { hostClient } from '@/lib/supabase'
import { clock, longDate } from '@/lib/time'
import { firstName, guestName, type ActionResult, type Guest, type Media, type Reminder, type SiteMedia } from '@/lib/types'

// Every action re-checks host membership and then acts through the host's own
// login, so row-level security is a second lock behind this one.
async function hostDb() {
  if (!(await getHost())) redirect('/host/login')
  return hostClient()
}

function explain(error: { message: string; code?: string; hint?: string | null }): { ok: false; error: string } {
  if (error.message.includes('CAPACITY_FULL')) return { ok: false, error: 'The yacht is at its captain-approved limit. Free a seat or raise the limit first.' }
  if (error.message.includes('LIMIT_BELOW_HELD')) return { ok: false, error: `You can’t go that low. ${error.hint ?? ''} Move someone to the waitlist first.` }
  if (error.message.includes('guests_email_unique')) return { ok: false, error: 'Another guest already has that email address.' }
  if (error.code === '23514') return { ok: false, error: 'One of those values isn’t allowed. To publish, the date must be confirmed and all essentials filled in.' }
  console.error('host action', error)
  return { ok: false, error: 'That didn’t save. Please try again.' }
}
const done = (message?: string): ActionResult => { revalidatePath('/', 'layout'); return { ok: true, message } }

export async function signIn(_: unknown, form: FormData): Promise<ActionResult> {
  const db = await hostClient()
  const { error } = await db.auth.signInWithPassword({ email: String(form.get('email') ?? ''), password: String(form.get('password') ?? '') })
  if (error) return { ok: false, error: error.status === 429 ? 'Too many tries. Please wait a few minutes.' : 'That email and password don’t match.' }
  if (!(await db.from('hosts').select('user_id').limit(1)).data?.length) {
    await db.auth.signOut()
    return { ok: false, error: 'This account isn’t a host for this event.' }
  }
  const next = String(form.get('next') ?? '')
  redirect(/^\/(host|preview)(\/[\w-]+)*$/.test(next) ? next : '/host')
}

export async function signOut() {
  await (await hostClient()).auth.signOut()
  redirect('/host/login')
}

// ── guests ──

const guestSchema = z.object({
  full_name: z.string().trim().min(1, 'Add a name.').max(120),
  email: z.union([z.literal(''), z.email('That email doesn’t look right.')]).transform((e) => e.toLowerCase() || null),
  phone: z.string().trim().max(40).transform((p) => p || null),
})
export async function addGuest(_: unknown, form: FormData): Promise<ActionResult> {
  const db = await hostDb()
  const p = guestSchema.safeParse({ full_name: form.get('full_name'), email: form.get('email') ?? '', phone: form.get('phone') ?? '' })
  if (!p.success) return { ok: false, error: p.error.issues[0].message }
  const { error } = await db.from('guests').insert(p.data)
  return error ? explain(error) : done(`${p.data.full_name} is on the list.`)
}

export async function updateGuest(id: string, form: FormData): Promise<ActionResult> {
  const db = await hostDb()
  const p = guestSchema.safeParse({ full_name: form.get('full_name'), email: form.get('email') ?? '', phone: form.get('phone') ?? '' })
  if (!p.success) return { ok: false, error: p.error.issues[0].message }
  // The host's spelling wins, so clear any name the guest typed.
  const { error } = await db.from('guests').update({ ...p.data, rsvp_name: null }).eq('id', id)
  return error ? explain(error) : done('Saved.')
}

export async function removeGuest(id: string): Promise<ActionResult> {
  const db = await hostDb()
  const { error } = await db.from('guests').delete().eq('id', id)
  return error ? explain(error) : done('Removed. Their link no longer works.')
}

export async function renewInvite(id: string): Promise<ActionResult> {
  const db = await hostDb()
  const { data: code, error } = await db.rpc('random_code', { len: 10 })
  if (error) return explain(error)
  const { error: failed } = await db.from('guests').update({ invite_code: code }).eq('id', id)
  return failed ? explain(failed) : done('New link created. The old one no longer works.')
}

const statuses = z.enum(['pending', 'requested', 'confirmed', 'waitlisted', 'declined', 'not_approved'])
export async function setStatus(id: string, status: string): Promise<ActionResult> {
  const db = await hostDb()
  const next = statuses.parse(status)
  const { data: before } = await db.from('guests').select('rsvp_status').eq('id', id).single()
  const { data: g, error } = await db.from('guests').update({ rsvp_status: next }).eq('id', id).select('*').single<Guest>()
  if (error) return explain(error)
  const e = ready(await getEventRow())
  if (next === 'confirmed' && before?.rsvp_status !== 'confirmed' && e?.published && g.email && emailReady()) {
    try {
      await sendEmail(g.email, 'You’re confirmed. Don’t miss the boat.', `Hi ${firstName(guestName(g))},\n\nYou’re officially on the list for Lisa à la Mer. Be at the dock by ${clock(e.arrival_time)} SHARP on ${longDate(e.event_date)}.\n\nYour boarding pass: ${inviteLink(g)}`)
      return done(`${guestName(g)} is confirmed and their boarding pass is on its way by email.`)
    } catch (err) {
      console.error(err)
      return done(`${guestName(g)} is confirmed, but the email didn’t send. Share their link yourself.`)
    }
  }
  return done(next === 'confirmed' ? `${guestName(g)} is confirmed. Their boarding pass is ready on their link.` : 'Updated.')
}

export async function setCheckedIn(id: string, checkedIn: boolean): Promise<ActionResult> {
  const db = await hostDb()
  const { data, error } = await db.from('guests').update({ checked_in_at: checkedIn ? new Date().toISOString() : null })
    .eq('id', id).eq('rsvp_status', 'confirmed').select('id')
  if (error) return explain(error)
  return data.length ? done(checkedIn ? 'Aboard!' : 'Check-in undone.') : { ok: false, error: 'Only confirmed guests can check in.' }
}

// ── event ──

const text = (max: number) => z.string().trim().max(max).transform((s) => s || null)
const time = z.string().regex(/^\d{2}:\d{2}/, 'Use a full time, like 12:30.')
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a full date.')
const link = z.string().trim().max(500).transform((s) => s || null).refine((s) => !s || (/^https:\/\//.test(s) && URL.canParse(s)), 'Links must start with https://')
const coord = (max: number) => z.string().trim().transform((s) => (s ? Number(s) : null)).refine((n) => n === null || Math.abs(n) <= max, 'Check the coordinates.')

const sections = {
  schedule: z.object({ event_date: day, arrival_time: time, departure_time: time, return_time: time, rsvp_deadline: day })
    .refine((v) => v.arrival_time < v.departure_time && v.departure_time < v.return_time, 'Arrival, departure and return need to be in that order.')
    .refine((v) => v.rsvp_deadline <= v.event_date, 'The RSVP deadline needs to be before the party.'),
  capacity: z.object({
    passenger_limit: z.coerce.number().int().min(1).max(200), reserved_spots: z.coerce.number().int().min(0).max(50),
    auto_approve: z.string().optional().transform((v) => v === 'on'),
  }),
  location: z.object({ address_line1: z.string().trim().min(1, 'Add the street address.').max(200), address_line2: text(200), latitude: coord(90), longitude: coord(180), slip: text(300), parking: text(1000) }),
  yacht: z.object({
    yacht_name: text(120), captain_name: text(120),
    yacht_features: z.string().transform((s) => s.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 8)),
  }),
  details: z.object({
    dress_code: text(1000), dining_note: text(600), drinks_note: text(600), announcement: text(500), weather_note: text(500),
    contact_name: text(120), contact_phone: text(40), contact_email: z.union([z.literal(''), z.email('Check the contact email.')]).transform((s) => s || null),
    playlist_url: link, gallery_mode: z.enum(['auto', 'open', 'closed']),
  }),
  gifts: z.object({
    zelle_name: text(120), zelle_id: text(254),
    cashtag: z.string().trim().transform((s) => s.replace(/^\$/, '') || null).refine((s) => !s || /^[A-Za-z][A-Za-z0-9_-]{0,19}$/.test(s), 'That Cash App tag doesn’t look right.'),
    registry_url: link, wishlist_url: link,
  }),
  itinerary: z.object({
    itinerary_extra: z.string().transform((s) => s.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split('|').map((x) => x.trim())))
      .refine((rows) => rows.every((r) => /^([01]\d|2[0-3]):[0-5]\d$/.test(r[0]) && r[1]), 'Write each line as 15:30 | Title | Optional note')
      .transform((rows) => rows.slice(0, 12).map(([t, title, note]) => ({ time: t, title, ...(note && { note }) })).sort((a, b) => a.time.localeCompare(b.time))),
  }),
}

export async function saveSection(section: keyof typeof sections, _: unknown, form: FormData): Promise<ActionResult> {
  const db = await hostDb()
  if (!Object.hasOwn(sections, section)) return { ok: false, error: 'Unknown section.' }
  const p = sections[section].safeParse(Object.fromEntries([...form].filter(([k]) => !k.startsWith('$'))))
  if (!p.success) return { ok: false, error: p.error.issues[0].message }
  const values: Record<string, unknown> = { ...p.data }
  let note = 'Saved. Guests see it right away.'
  if (section === 'schedule') {
    const row = await getEventRow()
    // A new date is a new promise: it has to be confirmed again before guests see it.
    if (row.event_date !== values.event_date) {
      Object.assign(values, { date_confirmed: false, published: false })
      note = 'Saved. Because the date changed, the invitation is offline until you confirm it again.'
    }
  }
  const { error } = await db.from('event').update(values).eq('id', 1)
  return error ? explain(error) : done(note)
}

export async function setFlag(flag: 'date_confirmed' | 'published', value: boolean): Promise<ActionResult> {
  const db = await hostDb()
  if (flag !== 'date_confirmed' && flag !== 'published') return { ok: false, error: 'Unknown setting.' }
  const row = await getEventRow()
  if (flag === 'published' && value && !(ready(row) && row.date_confirmed)) return { ok: false, error: 'Confirm the date and fill in the schedule and address first.' }
  const { error } = await db.from('event').update(flag === 'date_confirmed' && !value ? { date_confirmed: false, published: false } : { [flag]: value }).eq('id', 1)
  return error ? explain(error) : done(flag === 'published' ? (value ? 'The invitation is live.' : 'The invitation is offline.') : value ? 'Date confirmed.' : 'Date marked unconfirmed.')
}

export async function saveFaq(key: string, _: unknown, form: FormData): Promise<ActionResult> {
  const db = await hostDb()
  const answer = String(form.get('answer') ?? '').trim().slice(0, 2000) || null
  const { error } = await db.from('faqs').update({ answer }).eq('key', key)
  return error ? explain(error) : done(answer ? 'Published.' : 'Hidden from guests.')
}

// ── content ──

export async function setSongStatus(id: string, status: 'new' | 'approved' | 'passed'): Promise<ActionResult> {
  const { error } = await (await hostDb()).from('songs').update({ status }).eq('id', id)
  return error ? explain(error) : done()
}

export async function setMediaStatus(id: string, status: 'approved' | 'hidden'): Promise<ActionResult> {
  const { error } = await (await hostDb()).from('media').update({ status }).eq('id', id).neq('status', 'uploading')
  return error ? explain(error) : done()
}

export async function deleteMedia(id: string): Promise<ActionResult> {
  const db = await hostDb()
  const { data, error } = await db.from('media').delete().eq('id', id).select('path').maybeSingle<Pick<Media, 'path'>>()
  if (error) return explain(error)
  if (data) await removeFiles([data.path])
  return done('Deleted.')
}

const slotSchema = z.enum(['hero', 'yacht', 'style_1', 'style_2', 'style_3', 'style_4', 'style_5', 'style_6', 'style_7', 'zelle_qr', 'music'])
const slotMime = z.enum(['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'audio/mp4'])

export async function beginSlotUpload(slot: string, mime: string, size: number): Promise<ActionResult<{ path: string; url: string }>> {
  await hostDb()
  const s = slotSchema.safeParse(slot)
  const m = slotMime.safeParse(mime)
  if (!s.success || !m.success || !(size > 0 && size <= MAX_BYTES) || (s.data === 'music') === isImage(m.data)) {
    return { ok: false, error: slot === 'music' ? 'Choose an MP3 or M4A under 50 MB.' : 'Choose a JPEG, PNG or WebP under 50 MB.' }
  }
  const path = `site/${s.data}-${randomUUID()}.${EXT[m.data]}`
  return { ok: true, data: { path, url: await signUpload(path) } }
}

export async function finishSlotUpload(slot: string, path: string, mime: string): Promise<ActionResult> {
  const db = await hostDb()
  const s = slotSchema.parse(slot)
  const m = slotMime.parse(mime)
  if (!new RegExp(`^site/${s}-[0-9a-f-]{36}\\.\\w+$`).test(path)) return { ok: false, error: 'Please try that upload again.' }
  if (!(await verifyUpload(path, m))) return { ok: false, error: 'That file didn’t arrive intact. Please try again.' }
  const { data: old } = await db.from('site_media').select('path').eq('slot', s).maybeSingle<Pick<SiteMedia, 'path'>>()
  const { error } = await db.from('site_media').upsert({ slot: s, path, mime: m, updated_at: new Date().toISOString() })
  if (error) return explain(error)
  if (old) await removeFiles([old.path])
  return done('Updated.')
}

export async function clearSlot(slot: string): Promise<ActionResult> {
  const db = await hostDb()
  const { data, error } = await db.from('site_media').delete().eq('slot', slotSchema.parse(slot)).select('path').maybeSingle<Pick<SiteMedia, 'path'>>()
  if (error) return explain(error)
  if (data) await removeFiles([data.path])
  return done('Removed.')
}

// ── reminders ──

export async function saveReminder(kind: string, _: unknown, form: FormData): Promise<ActionResult> {
  const db = await hostDb()
  const subject = String(form.get('subject') ?? '').trim().slice(0, 200)
  const body = String(form.get('body') ?? '').trim().slice(0, 1500)
  if (!subject || !body) return { ok: false, error: 'Add a subject and a message.' }
  const { error } = await db.from('reminders').update({ subject, body }).eq('kind', kind)
  return error ? explain(error) : done('Saved.')
}

export async function armReminder(kind: string, armed: boolean): Promise<ActionResult> {
  const db = await hostDb()
  if (armed && !emailReady() && !smsReady()) return { ok: false, error: 'Connect email or text messaging first. Until then, use the share buttons.' }
  if (armed && !process.env.CRON_SECRET) return { ok: false, error: 'Scheduled sending needs CRON_SECRET to be set up. You can still use Send now.' }
  const { error } = await db.from('reminders').update({ armed, armed_at: armed ? new Date().toISOString() : null }).eq('kind', kind)
  return error ? explain(error) : done(armed ? 'Scheduled.' : 'Won’t be sent.')
}

export async function sendReminderNow(kind: string): Promise<ActionResult> {
  const db = await hostDb()
  if (!emailReady() && !smsReady()) return { ok: false, error: 'Connect email or text messaging first. Until then, use the share buttons.' }
  const e = ready(await getEventRow())
  if (!e?.published) return { ok: false, error: 'Publish the invitation first, or the links won’t open.' }
  const { data: r } = await db.from('reminders').select('*').eq('kind', kind).single<Reminder>()
  if (!r) return { ok: false, error: 'Unknown reminder.' }
  const rep = await deliverReminder(db, e, r)
  if (!rep.failed.length) await db.from('reminders').update({ completed_at: new Date().toISOString() }).eq('kind', kind)
  const parts = [`${rep.sent} sent`]
  if (rep.already) parts.push(`${rep.already} already received it`)
  if (rep.unreachable.length) parts.push(`no way to reach ${rep.unreachable.join(', ')}`)
  if (rep.failed.length) return { ok: false, error: `${parts.join('; ')}; failed for ${rep.failed.join(', ')}. Try again to resend only those.` }
  revalidatePath('/host')
  return { ok: true, message: `${parts.join('; ')}.` }
}
