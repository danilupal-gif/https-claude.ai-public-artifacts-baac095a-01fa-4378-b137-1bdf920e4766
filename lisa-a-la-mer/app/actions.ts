'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { siteUrl } from '@/lib/env'
import { galleryOpen, getEventRow, ready } from '@/lib/event'
import { EXT, MAX_BYTES, removeFiles, signUpload, verifyUpload } from '@/lib/media'
import { inviteLink, notifyHosts, sendEmail } from '@/lib/messaging'
import { emailReady } from '@/lib/env'
import { clientIpHash, getGuest, startGuestSession } from '@/lib/session'
import { admin } from '@/lib/supabase'
import { clock, longDate } from '@/lib/time'
import { firstName, GENRES, guestName, type ActionResult, type Media, type RsvpStatus } from '@/lib/types'

const SIGNED_OUT = { ok: false, error: 'Your invitation has timed out on this device. Please open your personal link again.' } as const
const OOPS = 'Something went wrong on our side and nothing was saved. Please try again in a moment.'

/** The invited guest, or null when the invitation isn't live. */
async function activeGuest() {
  const [guest, row] = await Promise.all([getGuest(), getEventRow()])
  const event = ready(row)
  return guest && row.published && event ? { guest, event } : null
}

export async function redeemCode(_: unknown, form: FormData): Promise<ActionResult> {
  const code = String(form.get('code') ?? '').slice(0, 60)
  if (!code.trim()) return { ok: false, error: 'Enter the code from your invitation.' }
  const db = admin()
  const { data: id, error } = await db.rpc('redeem_code', { p_code: code, p_ip_hash: await clientIpHash() })
  if (error) {
    if (error.message.includes('TOO_MANY')) return { ok: false, error: 'Too many tries. Please wait fifteen minutes and try again.' }
    console.error('redeemCode', error)
    return { ok: false, error: OOPS }
  }
  if (!id) return { ok: false, error: 'We don’t recognize that code. Check your invitation and try again.' }
  const { data: guest } = await db.from('guests').select('id, invite_code').eq('id', id).single()
  await startGuestSession(guest!)
  revalidatePath('/')
  return { ok: true }
}

const rsvpSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name.').max(120),
  email: z.email('Please enter a valid email address.').max(254),
  phone: z.string().trim().max(40).refine((p) => p.replace(/\D/g, '').length >= 10, 'Please enter your mobile number, with area code.'),
  attending: z.enum(['yes', 'no'], 'Let Lisa know if you’re coming.'),
  dietary: z.string().trim().max(1000),
  song: z.string().trim().max(200),
  message: z.string().trim().max(4000),
})

export type RsvpResult = ActionResult<{ status: RsvpStatus }> & { fields?: Partial<Record<keyof z.infer<typeof rsvpSchema>, string>> }

export async function submitRsvp(_: unknown, form: FormData): Promise<RsvpResult> {
  const active = await activeGuest()
  if (!active) return SIGNED_OUT
  const { guest, event } = active
  const parsed = rsvpSchema.safeParse(Object.fromEntries(['name', 'email', 'phone', 'attending', 'dietary', 'song', 'message'].map((k) => [k, form.get(k) ?? (k === 'attending' ? undefined : '')])))
  if (!parsed.success) {
    const fields: Record<string, string> = {}
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message
    return { ok: false, error: 'A few details need another look.', fields }
  }
  const v = parsed.data
  const { data: status, error } = await admin().rpc('submit_rsvp', {
    p_guest: guest.id, p_attending: v.attending === 'yes', p_name: v.name, p_email: v.email, p_phone: v.phone,
    p_dietary: v.dietary, p_song: v.song, p_message: v.message,
  })
  if (error) {
    if (error.message.includes('RSVP_CLOSED')) return { ok: false, error: 'RSVPs have closed. Please contact the host directly.' }
    if (error.message.includes('CONTACT_HOST')) return { ok: false, error: 'Please contact the host directly about your RSVP.' }
    if (error.message.includes('guests_email_unique')) return { ok: false, error: 'A few details need another look.', fields: { email: 'Another guest has already used this email address.' } }
    console.error('submitRsvp', error)
    return { ok: false, error: OOPS }
  }

  const outcome = status as RsvpStatus
  if (outcome !== guest.rsvp_status) {
    const line = {
      requested: 'would love to come and is waiting for your approval.', confirmed: 'is confirmed.',
      waitlisted: 'said yes, but the yacht is full, so they’re on the waitlist.', declined: 'can’t make it.',
    }[outcome as 'requested' | 'confirmed' | 'waitlisted' | 'declined']
    await notifyHosts(`RSVP: ${v.name}`, `${v.name} ${line}\n\n${siteUrl()}/host`)
    if (emailReady()) {
      const note = {
        requested: `We have your RSVP. Once it’s approved, your boarding pass will be waiting here: ${inviteLink(guest)}`,
        confirmed: `You’re on the list. Be at the dock by ${clock(event.arrival_time)} SHARP on ${longDate(event.event_date)}.\n\nYour boarding pass: ${inviteLink(guest)}`,
        waitlisted: `The yacht is currently full, so you’re on the waitlist. You’ll hear from the host if a spot opens up.`,
        declined: `Thank you for letting us know. We’ll miss you. If plans change before the deadline, you can update your reply: ${inviteLink(guest)}`,
      }[outcome as 'requested' | 'confirmed' | 'waitlisted' | 'declined']
      await sendEmail(v.email, 'Lisa à la Mer: your RSVP', `Hi ${firstName(v.name)},\n\n${note}`).catch((e) => console.error('rsvp email', e))
    }
  }
  revalidatePath('/')
  return { ok: true, data: { status: outcome } }
}

export async function requestSong(_: unknown, form: FormData): Promise<ActionResult> {
  const active = await activeGuest()
  if (!active) return SIGNED_OUT
  const song = String(form.get('title') ?? '').trim().slice(0, 180)
  if (!song) return { ok: false, error: 'Tell us the song and artist.' }
  const genre = GENRES.find((g) => g === form.get('genre'))
  const title = genre ? `${song} (${genre})` : song
  const db = admin()
  const { count } = await db.from('songs').select('*', { count: 'exact', head: true }).eq('guest_id', active.guest.id)
  if ((count ?? 0) >= 10) return { ok: false, error: 'That’s ten requests from you already. Save some room for everyone else!' }
  const { error } = await db.from('songs').insert({ guest_id: active.guest.id, title })
  if (error) { console.error('requestSong', error); return { ok: false, error: OOPS } }
  revalidatePath('/')
  return { ok: true, message: `“${song}” is on its way to Lisa.` }
}

const letterSchema = z.object({
  kind: z.enum(['wish', 'memory', 'compliment', 'private']),
  body: z.string().trim().min(1, 'Write a few words first.').max(4000, 'That’s a little long. Please keep it under 4,000 characters.'),
  mediaId: z.uuid().or(z.literal('')),
})

export async function sendLetter(input: { kind: string; body: string; mediaId: string }): Promise<ActionResult> {
  const active = await activeGuest()
  if (!active) return SIGNED_OUT
  const p = letterSchema.safeParse(input)
  if (!p.success) return { ok: false, error: p.error.issues[0].message }
  const { guest } = active
  const db = admin()
  const { count } = await db.from('messages').select('*', { count: 'exact', head: true }).eq('guest_id', guest.id)
  if ((count ?? 0) >= 20) return { ok: false, error: 'You’ve sent Lisa twenty letters already. She feels very loved.' }
  if (p.data.mediaId) {
    const { data } = await db.from('media').select('id').match({ id: p.data.mediaId, guest_id: guest.id, purpose: 'letter', status: 'approved' }).maybeSingle()
    if (!data) return { ok: false, error: 'Your photograph didn’t finish uploading. Please add it again.' }
  }
  const { error } = await db.from('messages').insert({
    guest_id: guest.id, author_name: guestName(guest), kind: p.data.kind, body: p.data.body, media_id: p.data.mediaId || null,
  })
  if (error) { console.error('sendLetter', error); return { ok: false, error: OOPS } }
  await db.from('activity').insert({ guest_id: guest.id, summary: `${guestName(guest)} left Lisa a letter` })
  revalidatePath('/')
  return { ok: true, message: 'Sealed and delivered. Only Lisa and the host can read it.' }
}

const uploadSchema = z.object({
  purpose: z.enum(['gallery', 'letter']),
  mime: z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']),
  size: z.number().int().positive().max(MAX_BYTES),
  caption: z.string().trim().max(300).default(''),
})

/** Step 1: reserve a place and hand back a one-time upload address. The file goes straight to private storage. */
export async function beginUpload(input: z.input<typeof uploadSchema>): Promise<ActionResult<{ id: string; url: string }>> {
  const active = await activeGuest()
  if (!active) return SIGNED_OUT
  const p = uploadSchema.safeParse(input)
  if (!p.success) return { ok: false, error: 'Please choose a JPEG, PNG, WebP, MP4 or MOV under 50 MB.' }
  const { guest, event } = active
  const { purpose, mime, caption } = p.data
  if (purpose === 'gallery' && !galleryOpen(event)) return { ok: false, error: 'The gallery opens when we meet at the dock.' }
  if (purpose === 'letter' && !mime.startsWith('image/')) return { ok: false, error: 'Letters can carry a photograph, not a video.' }
  const db = admin()
  const { count } = await db.from('media').select('*', { count: 'exact', head: true }).eq('guest_id', guest.id)
  if ((count ?? 0) >= 80) return { ok: false, error: 'You’ve reached the limit of 80 uploads. Thank you, paparazzi!' }
  const id = randomUUID()
  const path = `${purpose}/${id}.${EXT[mime]}`
  const { error } = await db.from('media').insert({ id, guest_id: guest.id, author_name: guestName(guest), purpose, path, mime, caption: caption || null })
  if (error) { console.error('beginUpload', error); return { ok: false, error: OOPS } }
  return { ok: true, data: { id, url: await signUpload(path) } }
}

/** Step 2: check what actually arrived before anyone can see it. */
export async function finishUpload(id: string): Promise<ActionResult> {
  const active = await activeGuest()
  if (!active) return SIGNED_OUT
  const { guest } = active
  const db = admin()
  const { data: m } = await db.from('media').select('*').match({ id: String(id), guest_id: guest.id, status: 'uploading' }).maybeSingle<Media>()
  if (!m) return { ok: false, error: 'We couldn’t find that upload. Please try again.' }
  if (!(await verifyUpload(m.path, m.mime))) {
    await removeFiles([m.path])
    await db.from('media').delete().eq('id', m.id)
    return { ok: false, error: 'That file didn’t arrive intact. Please try again.' }
  }
  // Letters are already private; gallery pictures wait for the host's okay.
  const { error } = await db.from('media').update({ status: m.purpose === 'letter' ? 'approved' : 'review' }).eq('id', m.id)
  if (error) { console.error('finishUpload', error); return { ok: false, error: OOPS } }
  if (m.purpose === 'gallery') await db.from('activity').insert({ guest_id: guest.id, summary: `${guestName(guest)} shared a ${m.mime.startsWith('video/') ? 'video' : 'photo'} for review` })
  revalidatePath('/')
  revalidatePath('/gallery')
  return { ok: true }
}
