import type { ReactNode } from 'react'
import { Guests, type GuestRow } from '@/components/host-guests'
import { Act, Field, SaveForm, SlotUpload, Toasts } from '@/components/host-ui'
import { cronReady, emailReady, siteUrl, smsReady } from '@/lib/env'
import { fill, getEventRow, getSiteMedia, ready, slotUrl } from '@/lib/event'
import { GRAPHICS } from '@/lib/graphics'
import { inviteLink, personalize, toE164 } from '@/lib/messaging'
import { isRecipient, REMINDER_LABELS, reminderDate } from '@/lib/reminders'
import { requireHost } from '@/lib/session'
import { hostClient } from '@/lib/supabase'
import { longDate } from '@/lib/time'
import { firstName, guestName, type Faq, type Guest, type Media, type Message, type Reminder, type Song } from '@/lib/types'
import { armReminder, deleteMedia, saveFaq, saveReminder, saveSection, sendReminderNow, setFlag, setMediaStatus, setSongStatus, signOut } from './actions'

const Panel = ({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) => (
  <section id={id} className="border-t-2 border-fg pt-6"><h2 className="font-display text-[clamp(2rem,4vw,2.75rem)] leading-tight">{title}</h2>{intro && <p className="mt-2 max-w-2xl text-muted">{intro}</p>}<div className="mt-7">{children}</div></section>
)
const Card = ({ title, children }: { title: string; children: ReactNode }) => <div className="border border-rule bg-field p-5 sm:p-6"><h3 className="title !text-xl">{title}</h3><div className="mt-4 space-y-4">{children}</div></div>
const small = 'btn btn-quiet !min-h-11 !px-4 !py-2 text-sm'

export default async function Dashboard() {
  const host = await requireHost()
  const db = await hostClient()
  const [row, site, guestsQ, songsQ, lettersQ, mediaQ, faqsQ, remindersQ, activityQ] = await Promise.all([
    getEventRow(), getSiteMedia(),
    db.from('guests').select('*').returns<Guest[]>(),
    db.from('songs').select('*').order('created_at').returns<Song[]>(),
    db.from('messages').select('*').order('created_at', { ascending: false }).returns<Message[]>(),
    db.from('media').select('*').eq('purpose', 'gallery').neq('status', 'uploading').order('created_at', { ascending: false }).returns<Media[]>(),
    db.from('faqs').select('*').order('sort').returns<Faq[]>(),
    db.from('reminders').select('*').returns<Reminder[]>(),
    db.from('activity').select('*').order('created_at', { ascending: false }).limit(12).returns<{ id: number; summary: string; created_at: string }[]>(),
  ])
  for (const q of [guestsQ, songsQ, lettersQ, mediaQ, faqsQ, remindersQ, activityQ]) if (q.error) throw new Error(q.error.message)
  const guests = guestsQ.data!, songs = songsQ.data!, letters = lettersQ.data!, media = mediaQ.data!, faqs = faqsQ.data!
  const e = ready(row)
  const n = (...s: Guest['rsvp_status'][]) => guests.filter((g) => s.includes(g.rsvp_status)).length
  const seatsLeft = row.passenger_limit - row.reserved_spots - n('requested', 'confirmed')
  const guestSeats = row.passenger_limit - row.reserved_spots
  const nameOf = (id: string | null) => { const g = guests.find((x) => x.id === id); return g ? guestName(g) : 'A guest' }
  const rows: GuestRow[] = guests.map((g) => ({
    ...g, link: inviteLink(g), dial: toE164(g.phone), songs: songs.filter((s) => s.guest_id === g.id).map((s) => s.title),
    invite: `${firstName(guestName(g))}, you’re invited to celebrate Lisa à la Mer, a Capricorn affair at sea.${e ? ` ${longDate(e.event_date)}, Miami. Kindly RSVP by ${longDate(e.rsvp_deadline, { weekday: false, year: false })}.` : ''} Your private invitation: ${inviteLink(g)}`,
  }))
  const messaging = emailReady() || smsReady()
  const toDo = [
    !row.date_confirmed && 'Confirm the date (January 10 on the booking, January 9 in the first plans)',
    !site.hero && 'Upload Lisa’s portrait', !site.yacht && 'Upload the yacht photo',
    !row.slip && 'Dock or slip number', !row.parking && 'Parking instructions', !row.dress_code && 'Official dress code',
    !(row.contact_phone || row.contact_email) && 'A host contact for guests',
    ...faqs.filter((f) => !f.answer).map((f) => `Answer: “${f.question}”`),
  ].filter(Boolean) as string[]
  const order = Object.keys(REMINDER_LABELS)
  const reminders = remindersQ.data!.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))

  return (
    <div className="tone-day min-h-dvh pb-24">
      <header className="tone-ocean">
        <div className="shell flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
          <p className="font-display text-2xl">Lisa <em>à la Mer</em></p>
          <span className="text-sm text-muted">Welcome, {host.display_name}</span>
          <div className="ml-auto flex flex-wrap gap-5 text-sm font-semibold"><a className="link py-3" href="/preview">Preview</a><a className="link py-3" href="/host/keepsake">Lisa’s letters</a><form action={signOut}><button className="link py-3">Sign out</button></form></div>
        </div>
        <nav aria-label="Dashboard" className="shell flex gap-6 overflow-x-auto border-t border-rule text-sm font-semibold">
          {[['guests', 'Guests'], ['event', 'Event'], ['photos', 'Photos'], ['gifts', 'Gifts'], ['faq', 'FAQ'], ['reminders', 'Reminders'], ['graphics', 'Graphics'], ['songs', 'Songs'], ['letters', 'Letters'], ['gallery', 'Gallery']].map(([h, l]) => <a key={h} href={`#${h}`} className="whitespace-nowrap py-3.5 hover:text-accent">{l}</a>)}
        </nav>
      </header>

      <main className="shell space-y-20 pt-10">
        <h1 className="sr-only">Host dashboard</h1>
        <div className="space-y-6">
          {!row.date_confirmed && (
            <div className="border-2 border-accent bg-field p-6">
              <h2 className="title">Please confirm the date before anyone sees this</h2>
              <p className="mt-2 max-w-3xl leading-relaxed">The yacht booking says <strong>{row.event_date ? longDate(row.event_date) : 'no date set yet'}</strong>, but the original plan was January 9. Check with Captain Nate and Lisa, then confirm. The invitation stays offline until you do.</p>
              {row.event_date && <div className="mt-4"><Act run={setFlag.bind(null, 'date_confirmed', true)} className="btn !min-h-11">{longDate(row.event_date, { year: false })} is right</Act></div>}
            </div>
          )}
          <div className={`flex flex-wrap items-center gap-x-6 gap-y-3 p-5 ${row.published ? 'bg-sea' : 'border border-rule bg-field'}`}>
            <p><strong>{row.published ? 'The invitation is live.' : 'The invitation is offline.'}</strong> <span className="text-muted">{row.published ? 'Guests with a personal link can open it.' : 'Guests see “Invitations open soon.”'}</span></p>
            <div className="ml-auto"><Act run={setFlag.bind(null, 'published', !row.published)} confirm={row.published ? 'Take the invitation offline for everyone?' : 'Publish the invitation? Guests with a link will be able to open it.'} className={row.published ? small : 'btn !min-h-11'} disabled={!row.date_confirmed}>{row.published ? 'Take offline' : 'Publish'}</Act></div>
          </div>

          <dl className="nums grid grid-cols-2 border-l border-t border-rule sm:grid-cols-3 lg:grid-cols-6">
            {([['Invited', guests.length], ['Confirmed', n('confirmed')], ['Need approval', n('requested')], ['No reply yet', n('pending')], ['Can’t make it', n('declined', 'not_approved')], ['Waitlist', n('waitlisted')]] as const).map(([k, v]) => <div key={k} className="border-b border-r border-rule p-4 sm:p-5"><dt className="text-sm text-muted">{k}</dt><dd className="font-display text-5xl">{v}</dd></div>)}
          </dl>
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="title !text-xl">{seatsLeft} guest {seatsLeft === 1 ? 'seat' : 'seats'} open</p><p className="text-sm text-muted">{row.passenger_limit} on board: {row.reserved_spots} set aside for Lisa and crew, {n('confirmed')} confirmed, {n('requested')} held for approval</p></div>
            <div className="mt-3 flex h-4 gap-1" role="img" aria-label={`${n('confirmed')} confirmed and ${n('requested')} held of ${guestSeats} guest seats`}>
              {Array.from({ length: row.passenger_limit }, (_, i) => <span key={i} className={`flex-1 ${i < row.reserved_spots ? 'bg-navy' : i < row.reserved_spots + n('confirmed') ? 'bg-ocean' : i < row.passenger_limit - seatsLeft ? 'bg-gold' : 'border border-rule bg-field'}`} />)}
            </div>
            {n('waitlisted') > 0 && seatsLeft > 0 && <p className="mt-3 font-semibold text-accent">A seat is open and {n('waitlisted')} {n('waitlisted') === 1 ? 'guest is' : 'guests are'} waiting. Approve whoever you’d like below; the longest wait is listed first.</p>}
            {e && <p className="mt-3 text-sm text-muted">RSVPs {new Date() < e.rsvpClosesAt ? 'close at midnight at the end of' : 'closed after'} {longDate(e.rsvp_deadline)}. {n('confirmed')} boarding {n('confirmed') === 1 ? 'pass' : 'passes'} issued, {guests.filter((g) => g.pass_saved_at).length} saved, {guests.filter((g) => g.checked_in_at).length} checked in.</p>}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title={toDo.length ? 'Still to confirm' : 'Everything’s confirmed'}>{toDo.length > 0 && <><p className="text-sm text-muted">Guests never see blanks. Unanswered items stay hidden until you fill them in.</p><ul className="space-y-2 text-[.9375rem]">{toDo.map((t) => <li key={t} className="border-t border-rule pt-2">{t}</li>)}</ul></>}</Card>
            <Card title="Latest activity"><ul className="space-y-2 text-[.9375rem]">{activityQ.data!.map((a) => <li key={a.id} className="border-t border-rule pt-2">{a.summary} <span className="whitespace-nowrap text-sm text-muted">{new Date(a.created_at).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span></li>)}</ul>{!activityQ.data!.length && <p className="text-muted">RSVPs will show up here as they come in.</p>}</Card>
          </div>
        </div>

        <Panel id="guests" title="Guest list"><Guests guests={rows} seatsLeft={seatsLeft} /></Panel>

        <Panel id="event" title="Event details" intro="Changes appear on the invitation, calendar file, boarding passes and graphics straight away.">
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Card title="Schedule"><SaveForm action={saveSection.bind(null, 'schedule')}><div className="grid gap-4 sm:grid-cols-2">
              <Field name="event_date" type="date" label="Date" value={row.event_date} required /><Field name="rsvp_deadline" type="date" label="RSVP deadline" value={row.rsvp_deadline} required />
              <Field name="arrival_time" type="time" label="Guests arrive" value={row.arrival_time?.slice(0, 5)} required /><Field name="departure_time" type="time" label="Yacht departs" value={row.departure_time?.slice(0, 5)} required /><Field name="return_time" type="time" label="Yacht returns" value={row.return_time?.slice(0, 5)} required />
            </div><p className="mt-3 text-sm text-muted">All times are Miami time.</p></SaveForm></Card>
            <Card title="Passenger limit"><SaveForm action={saveSection.bind(null, 'capacity')}><div className="space-y-4">
              <Field name="passenger_limit" type="number" min={1} max={200} label="Captain-approved limit" value={row.passenger_limit} hint="The booking lists 13 people. Ask Captain Nate whether that counts him." required />
              <Field name="reserved_spots" type="number" min={0} max={50} label="Seats set aside" value={row.reserved_spots} hint="Lisa is 1. Add 1 for the captain if he counts toward the limit." required />
              <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="auto_approve" defaultChecked={row.auto_approve} className="h-5 w-5 accent-ocean" />Confirm RSVPs automatically while seats last</label>
            </div></SaveForm></Card>
            <Card title="Location"><SaveForm action={saveSection.bind(null, 'location')}><div className="space-y-4">
              <Field name="address_line1" label="Street address" value={row.address_line1} required /><Field name="address_line2" label="City, state, ZIP" value={row.address_line2} />
              <Field name="slip" label="Dock or slip number" value={row.slip} rows={2} /><Field name="parking" label="Parking instructions" value={row.parking} rows={3} />
              <div className="grid gap-4 sm:grid-cols-2"><Field name="latitude" label="Latitude" value={row.latitude} inputMode="decimal" /><Field name="longitude" label="Longitude" value={row.longitude} inputMode="decimal" /></div><p className="text-sm text-muted">Coordinates are only used for the weather.</p>
            </div></SaveForm></Card>
            <Card title="The day"><SaveForm action={saveSection.bind(null, 'details')}><div className="space-y-4">
              <Field name="announcement" label="Announcement banner" value={row.announcement} rows={2} hint="Runs across the top of the invitation. Leave blank for none." />
              <Field name="weather_note" label="Weather note from the host" value={row.weather_note} rows={2} />
              <Field name="drinks_note" label="Drinks (BYOB)" value={row.drinks_note} rows={3} /><Field name="dining_note" label="Restaurant stop" value={row.dining_note} rows={3} hint="Add the restaurant’s name here once you have it." />
              <Field name="dress_code" label="Official dress code" value={row.dress_code} rows={2} />
              <div className="grid gap-4 sm:grid-cols-3"><Field name="contact_name" label="Host contact" value={row.contact_name} /><Field name="contact_phone" label="Phone" value={row.contact_phone} /><Field name="contact_email" label="Email" value={row.contact_email} /></div>
              <Field name="playlist_url" type="url" label="Spotify or Apple Music playlist" value={row.playlist_url} placeholder="https://" />
              <div><label className="label" htmlFor="gm">Guest gallery</label><select id="gm" name="gallery_mode" defaultValue={row.gallery_mode} className="field"><option value="auto">Opens at arrival time</option><option value="open">Open now</option><option value="closed">Closed</option></select></div>
            </div></SaveForm></Card>
            <Card title="Extra itinerary stops"><SaveForm action={saveSection.bind(null, 'itinerary')}><Field name="itinerary_extra" label="One per line" rows={4} hint="24-hour time | Title | Optional note. For example: 17:30 | Sunset toast | Bring your bubbles" value={row.itinerary_extra.map((i) => [i.time, i.title, i.note].filter(Boolean).join(' | ')).join('\n')} /></SaveForm></Card>
            <Card title="The yacht"><SaveForm action={saveSection.bind(null, 'yacht')}><div className="space-y-4"><Field name="yacht_name" label="Yacht" value={row.yacht_name} /><Field name="captain_name" label="Captain" value={row.captain_name} /><Field name="yacht_features" label="Confirmed features, one per line" rows={3} value={row.yacht_features.join('\n')} /></div></SaveForm></Card>
          </div>
        </Panel>

        <Panel id="photos" title="Photos and music" intro="Stored privately. Pictures are only resized, never retouched.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SlotUpload slot="hero" label="Lisa’s portrait" hint="The cover of the invitation and graphics." url={slotUrl(site.hero)} />
            <SlotUpload slot="yacht" label="The reserved yacht" hint="Use only photos of the actual boat. A larger original from Captain Nate will look sharper." url={slotUrl(site.yacht)} />
            <SlotUpload slot="music" audio label="Background music" hint="Optional MP3 or M4A you have the rights to. Without one, guests can play ocean sounds." url={slotUrl(site.music)} />
            {(['The slip', 'The set', 'The dip', 'The caftan', 'The Riviera', 'The Capri', 'The golden hour']).map((name, i) => <SlotUpload key={name} slot={`style_${i + 1}`} label={`Style Edit: ${name}`} hint="Optional photo for this look. Without one, guests see draped fabric they can re-color." url={slotUrl(site[`style_${i + 1}` as 'style_1'])} />)}
          </div>
        </Panel>

        <Panel id="gifts" title="Gifts" intro="Leave anything blank to hide it. Double-check payment details with Lisa: guests will send money to exactly what you type.">
          <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
            <Card title="Payment and registry links"><SaveForm action={saveSection.bind(null, 'gifts')}><div className="grid gap-4 sm:grid-cols-2">
              <Field name="zelle_name" label="Zelle: name on the account" value={row.zelle_name} /><Field name="zelle_id" label="Zelle: email or phone" value={row.zelle_id} /><Field name="cashtag" label="Cash App $cashtag" value={row.cashtag} hint="We make the QR code for you." /><div />
              <Field name="registry_url" type="url" label="Gift registry link" value={row.registry_url} placeholder="https://" /><Field name="wishlist_url" type="url" label="Wishlist link" value={row.wishlist_url} placeholder="https://" />
            </div></SaveForm></Card>
            <SlotUpload slot="zelle_qr" label="Zelle QR code" hint="Optional. Save it from Lisa’s banking app and upload it here. It shows once Zelle details are filled in." url={slotUrl(site.zelle_qr)} />
          </div>
        </Panel>

        <Panel id="faq" title="Before You Board" intro="Questions without an answer stay hidden. {arrival}, {departure} and {address} fill themselves in.">
          <div className="grid items-start gap-4 lg:grid-cols-2">{faqs.map((f) => <div key={f.key} className="border border-rule bg-field p-5"><p className="font-semibold">{f.question} {!f.answer && <span className="font-normal text-accent">Hidden</span>}</p>{e && f.answer?.includes('{') && <p className="mt-1 text-sm text-muted">{fill(f.answer, e)}</p>}<SaveForm action={saveFaq.bind(null, f.key)}><label className="sr-only" htmlFor={`q-${f.key}`}>Answer</label><textarea id={`q-${f.key}`} name="answer" rows={3} defaultValue={f.answer ?? ''} className="field mt-3 !min-h-0" /></SaveForm></div>)}</div>
        </Panel>

        <Panel id="reminders" title="Reminders" intro={messaging ? `Nothing goes out until you schedule it or press Send now. Sending by ${[emailReady() && 'email', smsReady() && 'text message'].filter(Boolean).join(' and ')}.` : 'Email and text messaging aren’t connected yet, so nothing can be sent from here. You can still copy any message, or use Text and WhatsApp beside each guest’s name.'}>
          <div className="space-y-4">{e && reminders.map((r) => {
            const to = guests.filter((g) => isRecipient(r.kind, g))
            const sample = personalize(r.body, e, to[0] ?? ({ full_name: 'Guest', rsvp_name: null, invite_code: 'CODE' } as Guest))
            return (
              <div key={r.kind} className="grid gap-6 border border-rule bg-field p-5 sm:p-6 lg:grid-cols-[1fr_1.3fr]">
                <div>
                  <h3 className="title !text-xl">{REMINDER_LABELS[r.kind]}</h3>
                  <p className="mt-1 text-sm text-muted">{longDate(reminderDate(r.kind, e))}, around 8 AM. {r.kind.startsWith('rsvp_') ? 'Goes to guests who haven’t replied' : 'Goes to confirmed guests'} ({to.length} right now).</p>
                  <p className="mt-3 text-sm font-semibold">{r.completed_at ? 'Sent' : r.armed ? 'Scheduled' : 'Not scheduled'}</p>
                  <div className="mt-4 flex flex-wrap items-start gap-2">
                    {!r.completed_at && <Act run={armReminder.bind(null, r.kind, !r.armed)} disabled={!r.armed && (!messaging || !cronReady())}>{r.armed ? 'Cancel schedule' : 'Schedule it'}</Act>}
                    <Act run={sendReminderNow.bind(null, r.kind)} confirm={`Send this to ${to.length} ${to.length === 1 ? 'guest' : 'guests'} now?`} disabled={!messaging || !to.length}>Send now</Act>
                  </div>
                </div>
                <details><summary className="cursor-pointer leading-relaxed"><span className="text-muted">{sample}</span> <span className="link text-sm font-semibold">Edit</span></summary><div className="mt-4"><SaveForm action={saveReminder.bind(null, r.kind)}><div className="space-y-3"><Field name="subject" label="Email subject" value={r.subject} /><Field name="body" label="Message" rows={5} value={r.body} hint="{name} {link} {date} {arrival} {departure} {address} {deadline}" /></div></SaveForm></div></details>
              </div>
            )
          })}{!e && <p className="text-muted">Fill in the schedule first.</p>}</div>
        </Panel>

        <Panel id="graphics" title="Graphics to share" intro="Made fresh from your event details every time, so they’re never out of date. Tap one to see it full size.">
          {e ? <ul className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">{Object.entries(GRAPHICS).map(([k, g]) => <li key={k}><a href={`/api/graphics/${k}`} target="_blank" className="block bg-field"><img src={`/api/graphics/${k}`} alt={g.label} loading="lazy" className="aspect-[9/14] w-full object-contain" /></a><p className="mt-2 font-semibold">{g.label}</p><p className="text-sm text-muted">{g.size}</p><a className="link inline-flex min-h-11 items-center text-sm font-semibold" href={`/api/graphics/${k}?save`} download>Download PNG</a></li>)}</ul> : <p className="text-muted">Fill in the schedule and address first.</p>}
        </Panel>

        <Panel id="songs" title="Song requests" intro="Approved songs show on the invitation.">
          <ul className="border-t border-rule">{songs.map((s) => <li key={s.id} className="flex flex-wrap items-center gap-3 border-b border-rule py-3"><span className="mr-auto min-w-0 [overflow-wrap:anywhere]"><strong>{s.title}</strong> <span className="text-sm text-muted">from {nameOf(s.guest_id)}{s.status !== 'new' && `, ${s.status === 'approved' ? 'approved' : 'passed'}`}</span></span>{s.status !== 'approved' && <Act run={setSongStatus.bind(null, s.id, 'approved')}>Approve</Act>}{s.status !== 'passed' && <Act run={setSongStatus.bind(null, s.id, 'passed')}>Pass</Act>}</li>)}</ul>{!songs.length && <p className="text-muted">No requests yet.</p>}
        </Panel>

        <Panel id="letters" title="Love letters" intro="Private to the two of you."><p className="title">{letters.length} {letters.length === 1 ? 'letter' : 'letters'} so far.</p><a className="btn mt-5" href="/host/keepsake">Open Lisa’s letters</a></Panel>

        <Panel id="gallery" title="Guest photos and videos" intro={<>Guests see a picture once you approve it. Onboard QR card: <a className="link" href="/api/graphics/gallery" target="_blank">open it</a>, or share {siteUrl()}/gallery.</>}>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">{media.map((m) => <li key={m.id} className="border border-rule bg-field p-2">{m.mime.startsWith('video/') ? <video src={`/api/media/${m.id}#t=0.1`} controls preload="metadata" className="aspect-square w-full object-cover" /> : <a href={`/api/media/${m.id}`} target="_blank"><img src={`/api/media/${m.id}`} alt={`From ${m.author_name}`} loading="lazy" className="aspect-square w-full object-cover" /></a>}<p className="mt-2 text-sm">{m.author_name} <span className="text-muted">{m.status === 'review' ? 'waiting' : m.status}</span></p><div className="mt-2 flex flex-wrap gap-2">{m.status !== 'approved' && <Act run={setMediaStatus.bind(null, m.id, 'approved')}>Approve</Act>}{m.status !== 'hidden' && <Act run={setMediaStatus.bind(null, m.id, 'hidden')}>Hide</Act>}<Act run={deleteMedia.bind(null, m.id)} confirm="Delete this for good?">Delete</Act></div></li>)}</ul>{!media.length && <p className="text-muted">Nothing shared yet.</p>}
        </Panel>
      </main>
      <Toasts />
    </div>
  )
}
