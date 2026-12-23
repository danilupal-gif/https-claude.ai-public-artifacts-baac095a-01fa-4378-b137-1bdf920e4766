'use client'

import { useMemo, useState } from 'react'
import { addGuest, removeGuest, renewInvite, setCheckedIn, setStatus, updateGuest } from '@/app/host/actions'
import type { Guest, RsvpStatus } from '@/lib/types'
import { CopyButton } from './copy'
import { Act, Field, SaveForm } from './host-ui'

export interface GuestRow extends Guest { link: string; invite: string; dial: string | null; songs: string[] }
const LABEL: Record<RsvpStatus, string> = { pending: 'No reply yet', requested: 'Needs approval', confirmed: 'Confirmed', waitlisted: 'Waitlist', declined: 'Can’t make it', not_approved: 'Not approved' }
const ORDER: RsvpStatus[] = ['requested', 'confirmed', 'waitlisted', 'pending', 'declined', 'not_approved']
const CHIP: Record<RsvpStatus, string> = { requested: 'bg-gold text-navy', confirmed: 'bg-ocean text-ivory', waitlisted: 'bg-sand text-navy', pending: 'border border-rule', declined: 'border border-rule text-muted', not_approved: 'border border-rule text-muted' }
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export function Guests({ guests, seatsLeft }: { guests: GuestRow[]; seatsLeft: number }) {
  const [startEmpty] = useState(guests.length === 0) // stays open while adding several
  const [filter, setFilter] = useState<RsvpStatus | 'all'>('all')
  const counts = useMemo(() => Object.fromEntries(ORDER.map((s) => [s, guests.filter((g) => g.rsvp_status === s).length])), [guests])
  const list = useMemo(() => guests.filter((g) => filter === 'all' || g.rsvp_status === filter)
    .sort((a, b) => ORDER.indexOf(a.rsvp_status) - ORDER.indexOf(b.rsvp_status) || (a.waitlisted_at ?? '').localeCompare(b.waitlisted_at ?? '') || a.full_name.localeCompare(b.full_name)), [guests, filter])
  return (
    <>
      <details className="border border-rule bg-field p-5" open={startEmpty}>
        <summary className="min-h-8 cursor-pointer font-semibold">Add a guest</summary>
        <div className="mt-4"><SaveForm action={addGuest} label="Add to the list" reset>
          <div className="grid gap-4 md:grid-cols-3"><Field name="full_name" label="Name" required maxLength={120} /><Field name="email" type="email" label="Email (optional)" /><Field name="phone" type="tel" label="Mobile (optional)" /></div>
        </SaveForm></div>
      </details>
      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Filter guests">
        {(['all', ...ORDER] as const).filter((s) => s === 'all' || counts[s] > 0).map((s) => <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)} className={`min-h-11 px-3 text-sm ${filter === s ? 'bg-fg text-bg' : 'border border-rule'}`}>{s === 'all' ? `Everyone ${guests.length}` : `${LABEL[s]} ${counts[s]}`}</button>)}
        <a href="/api/export" className="link ml-auto flex min-h-11 items-center text-sm font-semibold">Export CSV</a>
      </div>
      <ul className="mt-4 border-t border-rule">{list.map((g) => <Row key={g.id} g={g} seatsLeft={seatsLeft} />)}</ul>
      {!guests.length && <p className="py-8 text-muted">Nobody’s on the list yet. Add your first guest above and you’ll get a personal link to send them.</p>}
    </>
  )
}

function Row({ g, seatsLeft }: { g: GuestRow; seatsLeft: number }) {
  const s = g.rsvp_status
  const renamed = g.rsvp_name && g.rsvp_name.trim().toLowerCase() !== g.full_name.trim().toLowerCase()
  return (
    <li className="border-b border-rule py-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="title !text-xl">{g.full_name}</h3>
        <span className={`px-2.5 py-1 text-xs font-semibold ${CHIP[s]}`}>{LABEL[s]}</span>
        {g.checked_in_at && <span className="text-sm font-semibold text-ocean">Aboard since {when(g.checked_in_at)}</span>}
      </div>
      {renamed && <p className="mt-1 text-sm font-semibold text-accent">Replied as “{g.rsvp_name}”. Check it’s the same person before approving.</p>}
      <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">{[g.email, g.phone, g.dietary && `Dietary: ${g.dietary}`, g.songs.length && `Songs: ${g.songs.join(', ')}`].filter(Boolean).join('  ·  ') || 'No contact details yet'}</p>
      <p className="mt-1 text-sm text-muted">{[g.responded_at ? `Replied ${when(g.responded_at)}` : g.opened_at ? `Opened ${when(g.opened_at)}, hasn’t replied` : 'Hasn’t opened the invitation', g.confirmation_no && `Pass ${g.confirmation_no}, ${g.pass_saved_at ? 'saved' : 'not saved yet'}`].filter(Boolean).join('  ·  ')}</p>
      <div className="mt-4 flex flex-wrap items-start gap-2">
        {(s === 'requested' || s === 'waitlisted') && <Act run={() => setStatus(g.id, 'confirmed')} disabled={s === 'waitlisted' && seatsLeft < 1} className="btn !min-h-11 !px-4 !py-2 text-sm">{s === 'waitlisted' && seatsLeft < 1 ? 'No open seat' : 'Approve'}</Act>}
        {s === 'requested' && <><Act run={() => setStatus(g.id, 'waitlisted')}>Move to waitlist</Act><Act run={() => setStatus(g.id, 'not_approved')} confirm={`Decline ${g.full_name}’s RSVP?`}>Decline</Act></>}
        {s === 'confirmed' && <Act run={() => setCheckedIn(g.id, !g.checked_in_at)}>{g.checked_in_at ? 'Undo check-in' : 'Check in'}</Act>}
        <CopyButton text={g.invite} label="Copy invitation" copied="Invitation copied" className="btn btn-quiet !min-h-11 !px-4 !py-2 text-sm" />
        {g.dial && <><a className="btn btn-quiet !min-h-11 !px-4 !py-2 text-sm" href={`sms:${g.dial}?&body=${encodeURIComponent(g.invite)}`}>Text</a><a className="btn btn-quiet !min-h-11 !px-4 !py-2 text-sm" target="_blank" rel="noreferrer" href={`https://wa.me/${g.dial.slice(1)}?text=${encodeURIComponent(g.invite)}`}>WhatsApp</a></>}
        <details className="w-full"><summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-semibold">Edit and more</summary><Edit g={g} /></details>
      </div>
    </li>
  )
}

function Edit({ g }: { g: GuestRow }) {
  const s = g.rsvp_status
  return (
    <div className="mt-2 border border-rule bg-field p-5">
      <p className="mb-4 text-sm [overflow-wrap:anywhere]">Link: <strong>{g.link}</strong><br />Code: <strong className="tracking-widest">{g.invite_code}</strong></p>
      <SaveForm action={(_, fd) => updateGuest(g.id, fd)}>
        <div className="grid gap-4 md:grid-cols-3"><Field name="full_name" label="Name" value={g.full_name} required /><Field name="email" type="email" label="Email" value={g.email} /><Field name="phone" type="tel" label="Mobile" value={g.phone} /></div>
      </SaveForm>
      <div className="mt-6 flex flex-wrap items-start gap-2 border-t border-rule pt-5">
        {s === 'confirmed' && <><a className="btn btn-quiet !min-h-11 !px-4 !py-2 text-sm" href={`/api/pass/png?guest=${g.id}`} target="_blank">View boarding pass</a><Act run={() => setStatus(g.id, 'waitlisted')} confirm={`Move ${g.full_name} to the waitlist? Their boarding pass will stop working.`}>Move to waitlist</Act></>}
        {s !== 'confirmed' && s !== 'requested' && s !== 'waitlisted' && <Act run={() => setStatus(g.id, 'confirmed')} confirm={`Confirm ${g.full_name} for a seat on their behalf?`}>Confirm for them</Act>}
        {s !== 'declined' && <Act run={() => setStatus(g.id, 'declined')} confirm={`Mark ${g.full_name} as not coming?`}>Mark as not coming</Act>}
        {s !== 'pending' && <Act run={() => setStatus(g.id, 'pending')} confirm="Reset this RSVP so they can answer again?">Reset RSVP</Act>}
        <Act run={() => renewInvite(g.id)} confirm="Create a new link? The one you already sent will stop working.">New link</Act>
        <Act run={() => removeGuest(g.id)} confirm={`Remove ${g.full_name} from the guest list? This can’t be undone.`}>Remove guest</Act>
      </div>
    </div>
  )
}
