import 'server-only'
import { cache } from 'react'
import { admin } from './supabase'
import { addDays, clock, longDate, zonedToUtc } from './time'
import type { EventRow, SiteMedia, Slot } from './types'

/** An event with every essential filled in, plus the instants derived from it. */
export interface ReadyEvent extends EventRow {
  event_date: string
  arrival_time: string
  departure_time: string
  return_time: string
  rsvp_deadline: string
  address_line1: string
  arrivalAt: Date
  departureAt: Date
  returnAt: Date
  rsvpClosesAt: Date
}

export const getEventRow = cache(async (): Promise<EventRow> => {
  const { data, error } = await admin().from('event').select('*').eq('id', 1).single<EventRow>()
  if (error) throw new Error(error.message)
  return data
})

export function ready(e: EventRow): ReadyEvent | null {
  const { event_date, arrival_time, departure_time, return_time, rsvp_deadline, address_line1 } = e
  if (!event_date || !arrival_time || !departure_time || !return_time || !rsvp_deadline || !address_line1) return null
  const at = (t: string) => zonedToUtc(event_date, t, e.timezone)
  return {
    ...e, event_date, arrival_time, departure_time, return_time, rsvp_deadline, address_line1,
    arrivalAt: at(arrival_time), departureAt: at(departure_time), returnAt: at(return_time),
    // Open through 11:59:59 PM on the deadline day.
    rsvpClosesAt: zonedToUtc(addDays(rsvp_deadline, 1), '00:00', e.timezone),
  }
}

export const address = (e: Pick<EventRow, 'address_line1' | 'address_line2'>) =>
  [e.address_line1, e.address_line2].filter(Boolean).join(', ')

export function fill(template: string, e: ReadyEvent, extra: Record<string, string> = {}): string {
  const vars: Record<string, string> = {
    arrival: clock(e.arrival_time), departure: clock(e.departure_time), return: clock(e.return_time),
    date: longDate(e.event_date, { year: false }), deadline: longDate(e.rsvp_deadline, { weekday: false, year: false }),
    address: address(e).replace(/, Florida (?=\d)/, ', FL '), ...extra,
  }
  return template.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m)
}

export type Phase = 'before' | 'arrival' | 'sailing' | 'after'
export function phaseAt(e: Pick<ReadyEvent, 'arrivalAt' | 'departureAt' | 'returnAt'>, now = new Date()): Phase {
  if (now < e.arrivalAt) return 'before'
  if (now < e.departureAt) return 'arrival'
  return now < e.returnAt ? 'sailing' : 'after'
}

export function galleryOpen(e: ReadyEvent, now = new Date()) {
  return e.gallery_mode === 'open' || (e.gallery_mode === 'auto' && now >= e.arrivalAt)
}

export const getSiteMedia = cache(async (): Promise<Partial<Record<Slot, SiteMedia>>> => {
  const { data, error } = await admin().from('site_media').select('*').returns<SiteMedia[]>()
  if (error) throw new Error(error.message)
  return Object.fromEntries(data.map((m) => [m.slot, m]))
})
/** Versioned so replacing a photo busts caches. */
export const slotUrl = (m: SiteMedia | undefined) => (m ? `/api/photo/${m.slot}?v=${Date.parse(m.updated_at)}` : null)
