export type RsvpStatus = 'pending' | 'requested' | 'confirmed' | 'waitlisted' | 'declined' | 'not_approved'

export interface EventRow {
  event_date: string | null
  arrival_time: string | null
  departure_time: string | null
  return_time: string | null
  timezone: string
  rsvp_deadline: string | null
  date_confirmed: boolean
  published: boolean
  passenger_limit: number
  reserved_spots: number
  auto_approve: boolean
  address_line1: string | null
  address_line2: string | null
  latitude: number | null
  longitude: number | null
  marine_zones: string
  parking: string | null
  slip: string | null
  yacht_name: string | null
  captain_name: string | null
  yacht_features: string[]
  dress_code: string | null
  announcement: string | null
  weather_note: string | null
  dining_note: string | null
  drinks_note: string | null
  itinerary_extra: { time: string; title: string; note?: string }[]
  contact_name: string | null
  contact_phone: string | null
  contact_email: string | null
  zelle_name: string | null
  zelle_id: string | null
  cashtag: string | null
  registry_url: string | null
  wishlist_url: string | null
  playlist_url: string | null
  gallery_mode: 'auto' | 'open' | 'closed'
  updated_at: string
}

export interface Guest {
  id: string
  full_name: string
  email: string | null
  phone: string | null
  invite_code: string
  rsvp_status: RsvpStatus
  rsvp_name: string | null
  dietary: string | null
  responded_at: string | null
  waitlisted_at: string | null
  approved_at: string | null
  confirmation_no: string | null
  pass_token: string
  pass_saved_at: string | null
  checked_in_at: string | null
  opened_at: string | null
  created_at: string
}

export interface Song { id: string; guest_id: string | null; title: string; from_rsvp: boolean; status: 'new' | 'approved' | 'passed'; created_at: string }
export type MessageKind = 'wish' | 'memory' | 'compliment' | 'private'
export interface Message { id: string; guest_id: string | null; author_name: string; kind: MessageKind; body: string; media_id: string | null; from_rsvp: boolean; created_at: string }
export interface Media { id: string; guest_id: string | null; author_name: string; purpose: 'gallery' | 'letter'; path: string; mime: string; caption: string | null; status: 'uploading' | 'review' | 'approved' | 'hidden'; created_at: string }
export type Slot = 'hero' | 'yacht' | `style_${1 | 2 | 3 | 4 | 5 | 6 | 7}` | 'zelle_qr' | 'music'
export interface SiteMedia { slot: Slot; path: string; mime: string; updated_at: string }
export type ReminderKind = 'rsvp_soon' | 'rsvp_day' | 'week_before' | 'day_before' | 'event_morning'
export interface Reminder { kind: ReminderKind; subject: string; body: string; armed: boolean; armed_at: string | null; completed_at: string | null }
export const GENRES = ['R&B', 'Afrobeats', 'Amapiano', 'Dancehall', 'Soulful House'] as const

export interface Faq { key: string; sort: number; question: string; answer: string | null }

export const guestName = (g: Pick<Guest, 'rsvp_name' | 'full_name'>) => g.rsvp_name || g.full_name
export const firstName = (name: string) => name.trim().split(/\s+/)[0]

/** Result every server action returns; the UI always has something honest to show. */
export type ActionResult<T = undefined> = { ok: true; message?: string; data?: T } | { ok: false; error: string }
