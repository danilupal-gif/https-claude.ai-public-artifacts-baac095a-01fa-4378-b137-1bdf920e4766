import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { emailReady, smsReady } from './env'
import type { ReadyEvent } from './event'
import { personalize, sendEmail, sendSms, toE164 } from './messaging'
import { addDays } from './time'
import type { Guest, Reminder, ReminderKind } from './types'

export const REMINDER_LABELS: Record<ReminderKind, string> = {
  rsvp_soon: 'RSVP deadline approaching',
  rsvp_day: 'RSVP deadline day',
  week_before: 'One week before',
  day_before: '24 hours before',
  event_morning: 'Event morning',
}

export const reminderDate = (kind: ReminderKind, e: ReadyEvent): string => ({
  rsvp_soon: addDays(e.rsvp_deadline, -3), rsvp_day: e.rsvp_deadline,
  week_before: addDays(e.event_date, -7), day_before: addDays(e.event_date, -1), event_morning: e.event_date,
})[kind]

/** RSVP nudges go to people who haven't answered; everything else to confirmed guests. */
export const isRecipient = (kind: ReminderKind, g: Pick<Guest, 'rsvp_status'>) =>
  g.rsvp_status === (kind.startsWith('rsvp_') ? 'pending' : 'confirmed')

export interface SendReport { sent: number; already: number; unreachable: string[]; failed: string[] }

/**
 * Sends one reminder to everyone it applies to. Each delivery is claimed in the
 * database before sending, so a retry or a second click never messages twice.
 */
export async function deliverReminder(db: SupabaseClient, e: ReadyEvent, r: Reminder): Promise<SendReport> {
  const { data: guests, error } = await db.from('guests').select('*').returns<Guest[]>()
  if (error) throw new Error(error.message)
  const report: SendReport = { sent: 0, already: 0, unreachable: [], failed: [] }

  for (const g of guests.filter((x) => isRecipient(r.kind, x))) {
    const phone = toE164(g.phone)
    const channels: ('email' | 'sms')[] = []
    if (g.email && emailReady()) channels.push('email')
    if (phone && smsReady()) channels.push('sms')
    if (!channels.length) { report.unreachable.push(g.full_name); continue }

    for (const channel of channels) {
      const key = { kind: r.kind, guest_id: g.id, channel }
      const { error: claimed } = await db.from('reminder_deliveries').insert(key)
      if (claimed?.code === '23505') { report.already++; continue }
      if (claimed) throw new Error(claimed.message)
      try {
        const text = personalize(r.body, e, g)
        if (channel === 'email') await sendEmail(g.email!, personalize(r.subject, e, g), text, `${r.kind}-${g.id}`)
        else await sendSms(phone!, text)
        report.sent++
      } catch (err) {
        console.error('reminder', r.kind, channel, err)
        await db.from('reminder_deliveries').delete().match(key) // release the claim so it can be retried
        report.failed.push(g.full_name)
      }
    }
  }
  return report
}
