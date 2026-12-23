import { timingSafeEqual } from 'node:crypto'
import { getEventRow, ready } from '@/lib/event'
import { deliverReminder, reminderDate } from '@/lib/reminders'
import { admin } from '@/lib/supabase'
import { zonedDate } from '@/lib/time'
import type { Reminder } from '@/lib/types'

export const maxDuration = 60

/** Runs each morning. Sends only what a host has armed, and only on its day. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  const given = Buffer.from(req.headers.get('authorization') ?? '')
  const want = Buffer.from(`Bearer ${secret}`)
  if (!secret || given.length !== want.length || !timingSafeEqual(given, want)) return new Response('Unauthorized', { status: 401 })

  const event = ready(await getEventRow())
  if (!event?.published) return Response.json({ skipped: 'not published' })
  const db = admin()
  const today = zonedDate(new Date(), event.timezone)
  const { data, error } = await db.from('reminders').select('*').eq('armed', true).is('completed_at', null).returns<Reminder[]>()
  if (error) return Response.json({ error: 'database' }, { status: 500 })

  const results: Record<string, unknown> = {}
  for (const r of data.filter((x) => reminderDate(x.kind, event) === today)) {
    const rep = await deliverReminder(db, event, r)
    if (!rep.failed.length) await db.from('reminders').update({ completed_at: new Date().toISOString() }).eq('kind', r.kind)
    await db.from('activity').insert({ summary: `Reminder sent: ${rep.sent} delivered, ${rep.failed.length} failed, ${rep.unreachable.length} without contact details` })
    results[r.kind] = { sent: rep.sent, failed: rep.failed.length, unreachable: rep.unreachable.length }
  }
  return Response.json({ today, results })
}
