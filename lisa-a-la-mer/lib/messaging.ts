import 'server-only'
import { emailReady, required, siteUrl, smsReady } from './env'
import { fill, type ReadyEvent } from './event'
import { firstName, guestName, type Guest } from './types'

const html = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

export async function sendEmail(to: string | string[], subject: string, text: string, idempotencyKey?: string) {
  if (!emailReady()) throw new Error('Email is not configured')
  const body = html(text).replace(/https?:\/\/\S+/g, (u) => `<a href="${u}" style="color:#073F58">${u}</a>`).replace(/\n/g, '<br>')
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${required('RESEND_API_KEY')}`, 'Content-Type': 'application/json',
      ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }),
    },
    body: JSON.stringify({
      from: required('EMAIL_FROM'), to, subject, text,
      html: `<div style="background:#F7F3E9;padding:40px 20px"><div style="max-width:480px;margin:auto;font-family:Georgia,serif;color:#101B24"><p style="font-size:24px;letter-spacing:.08em;margin:0 0 24px;color:#073F58">LISA À LA MER</p><p style="font-size:17px;line-height:1.6;margin:0">${body}</p></div></div>`,
    }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 200)}`)
}

/** US numbers typed any way → +1XXXXXXXXXX. Returns null if it can't be dialed. */
export function toE164(phone: string | null): string | null {
  if (!phone) return null
  const digits = phone.replace(/\D/g, '')
  if (phone.trim().startsWith('+')) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null
  if (digits.length === 10) return `+1${digits}`
  return digits.length === 11 && digits[0] === '1' ? `+${digits}` : null
}

export async function sendSms(to: string, body: string) {
  if (!smsReady()) throw new Error('Text messaging is not configured')
  const sid = required('TWILIO_ACCOUNT_SID')
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${sid}:${required('TWILIO_AUTH_TOKEN')}`).toString('base64')}` },
    body: new URLSearchParams({ To: to, From: required('TWILIO_FROM'), Body: body }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`Twilio answered ${res.status}: ${(await res.text()).slice(0, 200)}`)
}

/** Tells the hosts something happened. Never blocks or fails the guest's RSVP. */
export async function notifyHosts(subject: string, text: string) {
  const to = (process.env.HOST_NOTIFY_EMAILS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!to.length || !emailReady()) return
  try { await sendEmail(to, subject, text) } catch (err) { console.error('notifyHosts', err) }
}

export const inviteLink = (g: Pick<Guest, 'invite_code'>) => `${siteUrl()}/i/${g.invite_code}`

export const personalize = (template: string, e: ReadyEvent, g: Guest) =>
  fill(template, e, { name: firstName(guestName(g)), link: inviteLink(g) })
