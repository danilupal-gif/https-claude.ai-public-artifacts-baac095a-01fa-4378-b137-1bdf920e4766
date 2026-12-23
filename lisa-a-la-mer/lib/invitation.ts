import 'server-only'
import QRCode from 'qrcode'
import { fill, galleryOpen, getSiteMedia, phaseAt, slotUrl, address, type Phase, type ReadyEvent } from './event'
import { googleCalendarUrl } from './ics'
import { admin } from './supabase'
import { clock, longDate } from './time'
import { guestName, type Faq, type Guest, type Media, type Message, type Song } from './types'

export interface GalleryItem { id: string; video: boolean; caption: string | null; author: string; mine: boolean; status: Media['status'] }

/** Everything a guest is allowed to see, already formatted. Raw rows never reach the browser. */
export async function loadInvitation(event: ReadyEvent, guest: Guest | null) {
  const db = admin()
  const none = '00000000-0000-0000-0000-000000000000'
  const gid = guest?.id ?? none
  const [photos, faqs, songs, letters, media, guests] = await Promise.all([
    getSiteMedia(),
    db.from('faqs').select('*').not('answer', 'is', null).order('sort').returns<Faq[]>(),
    db.from('songs').select('*').or(`status.eq.approved,guest_id.eq.${gid}`).order('created_at').returns<Song[]>(),
    db.from('messages').select('*').eq('guest_id', gid).order('created_at').returns<Message[]>(),
    db.from('media').select('*').eq('purpose', 'gallery').or(`status.eq.approved,and(guest_id.eq.${gid},status.eq.review)`).order('created_at', { ascending: false }).returns<Media[]>(),
    db.from('guests').select('rsvp_status').returns<Pick<Guest, 'rsvp_status'>[]>(),
  ])
  for (const r of [faqs, songs, letters, media, guests]) if (r.error) throw new Error(r.error.message)
  const held = guests.data!.filter((g) => ['requested', 'confirmed'].includes(g.rsvp_status)).length
  const waiting = guests.data!.filter((g) => g.rsvp_status === 'waitlisted').length
  const now = new Date()
  const e = event
  return {
    phase: phaseAt(e, now) as Phase,
    arrivalIso: e.arrivalAt.toISOString(), departureIso: e.departureAt.toISOString(), returnIso: e.returnAt.toISOString(),
    date: longDate(e.event_date), dateNoYear: longDate(e.event_date, { year: false }),
    arrival: clock(e.arrival_time), departure: clock(e.departure_time), return: clock(e.return_time),
    deadline: longDate(e.rsvp_deadline, { weekday: false }), rsvpOpen: now < e.rsvpClosesAt,
    boatFull: e.passenger_limit - e.reserved_spots - held <= waiting,
    address1: e.address_line1, address2: e.address_line2, addressLine: address(e),
    mapEmbed: `https://www.google.com/maps?q=${encodeURIComponent(address(e))}&z=14&output=embed`,
    appleMaps: `https://maps.apple.com/?q=${encodeURIComponent(address(e))}`,
    googleMaps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address(e))}`,
    directions: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address(e))}`,
    googleCalendar: googleCalendarUrl(e),
    parking: e.parking, slip: e.slip, yacht: e.yacht_name, captain: e.captain_name, features: e.yacht_features,
    dining: e.dining_note, drinks: e.drinks_note,
    dressCode: e.dress_code, announcement: e.announcement, weatherNote: e.weather_note, playlist: e.playlist_url,
    itinerary: e.itinerary_extra.map((i) => ({ ...i, time: clock(i.time) })),
    contact: e.contact_name || e.contact_phone || e.contact_email ? { name: e.contact_name, phone: e.contact_phone, email: e.contact_email } : null,
    gifts: {
      zelle: e.zelle_id ? { id: e.zelle_id, name: e.zelle_name, qr: slotUrl(photos.zelle_qr) } : null,
      cashApp: e.cashtag ? { tag: `$${e.cashtag}`, url: `https://cash.app/$${e.cashtag}`, qr: await QRCode.toDataURL(`https://cash.app/$${e.cashtag}`, { margin: 1, width: 360, color: { dark: '#101B24', light: '#FFFDF7' } }) } : null,
      registry: e.registry_url, wishlist: e.wishlist_url,
    },
    photos: { hero: slotUrl(photos.hero), yacht: slotUrl(photos.yacht), style: Object.fromEntries(Object.values(photos).filter((m) => m.slot.startsWith('style_')).map((m) => [m.slot, slotUrl(m)!])), music: slotUrl(photos.music) },
    faqs: faqs.data!.map((f) => ({ key: f.key, q: f.question, a: fill(f.answer!, e) })),
    songs: songs.data!.map((s) => ({ id: s.id, title: s.title, mine: s.guest_id === gid, approved: s.status === 'approved' })),
    letters: letters.data!.map((m) => ({ id: m.id, kind: m.kind, body: m.body, photo: m.media_id })),
    gallery: media.data!.map((m): GalleryItem => ({ id: m.id, video: m.mime.startsWith('video/'), caption: m.caption, author: m.author_name, mine: m.guest_id === gid, status: m.status })),
    galleryOpen: galleryOpen(e, now),
    guest: guest && {
      name: guestName(guest), email: guest.email ?? '', phone: guest.phone ?? '', dietary: guest.dietary ?? '', status: guest.rsvp_status,
      confirmation: guest.confirmation_no,
      song: songs.data!.find((s) => s.guest_id === gid && s.from_rsvp)?.title ?? '',
      message: letters.data!.find((m) => m.from_rsvp)?.body ?? '',
    },
  }
}
export type InvitationData = Awaited<ReturnType<typeof loadInvitation>>
