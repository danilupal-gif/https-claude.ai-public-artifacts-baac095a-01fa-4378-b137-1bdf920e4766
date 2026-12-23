'use client'

import { startTransition, useActionState, useEffect, useRef, useState } from 'react'
import { submitRsvp } from '@/app/actions'
import type { InvitationData } from '@/lib/invitation'
import type { RsvpStatus } from '@/lib/types'

const REPLY: Record<Exclude<RsvpStatus, 'pending'>, [string, string]> = {
  requested: ['Your RSVP is in.', 'Your seat is being held while the host confirms the list. Your boarding pass appears here as soon as you’re approved.'],
  confirmed: ['You’re coming aboard.', 'Your boarding pass is ready below.'],
  waitlisted: ['You’re on the waitlist.', 'The yacht is at its limit right now. If a seat opens, the host will be in touch.'],
  declined: ['We’ll miss you.', 'Thank you for letting Lisa know. If plans change, you can update your reply until the deadline.'],
  not_approved: ['Please speak with the host.', 'We couldn’t confirm this RSVP. The host can tell you more.'],
}

export function Rsvp({ guest, deadline, open, full, contact, preview }: Pick<InvitationData, 'guest' | 'deadline' | 'contact'> & { open: boolean; full: boolean; preview: boolean }) {
  const [state, action, pending] = useActionState(submitRsvp, null)
  const status = guest?.status ?? 'pending'
  const [editing, setEditing] = useState(status === 'pending')
  const [attending, setAttending] = useState(status === 'pending' ? '' : status === 'declined' ? 'no' : 'yes')
  const reply = useRef<HTMLHeadingElement>(null)
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state?.ok) { setEditing(false); requestAnimationFrame(() => reply.current?.focus()) }
    else if (state?.fields) form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
  }, [state])

  const who = contact ? (
    <>{contact.name ?? 'the host'}{contact.phone && <> at <a className="link" href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}>{contact.phone}</a></>}{contact.email && <> at <a className="link" href={`mailto:${contact.email}`}>{contact.email}</a></>}</>
  ) : 'the host directly'

  if (!editing && status !== 'pending') {
    const [head, body] = REPLY[status]
    return (
      <div role="status">
        <h3 ref={reply} tabIndex={-1} className="title !text-[clamp(2rem,5vw,3rem)] outline-none">{head}</h3>
        <p className="lede mt-4">{body}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {status === 'confirmed' && <a className="btn" href="#pass">See your boarding pass</a>}
          {open && status !== 'not_approved' && <button className="btn btn-quiet" onClick={() => setEditing(true)}>Change my reply</button>}
        </div>
        {(!open || status === 'not_approved') && <p className="mt-6 text-muted">Need to change something? Please contact {who}.</p>}
      </div>
    )
  }
  if (!open) return <div><h3 className="title !text-[clamp(2rem,5vw,3rem)]">RSVPs are closed.</h3><p className="lede mt-4">The list was finalized after {deadline}. To ask about coming aboard, please contact {who}.</p></div>

  const err = state && !state.ok ? state.fields ?? {} : {}
  const F = (name: keyof NonNullable<typeof err>, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, optional = false) => (
    <div>
      <label className="label" htmlFor={`r-${name}`}>{label}{optional && <span className="font-normal text-muted"> (optional)</span>}</label>
      <input id={`r-${name}`} name={name} className="field" aria-invalid={!!err[name]} aria-describedby={err[name] ? `e-${name}` : undefined} {...props} />
      {err[name] && <p id={`e-${name}`} className="error mt-2">{err[name]}</p>}
    </div>
  )
  return (
    // onSubmit instead of action keeps what was typed when the server sends back a correction
    <form ref={form} noValidate className="space-y-6" onSubmit={(e) => { e.preventDefault(); if (!preview) { const fd = new FormData(e.currentTarget); startTransition(() => action(fd)) } }}>
      <fieldset>
        <legend className="label">Will you be joining us?</legend>
        <div className="grid grid-cols-2 gap-3">
          <label className="choice"><input type="radio" name="attending" value="yes" checked={attending === 'yes'} onChange={() => setAttending('yes')} aria-invalid={!!err.attending} />I’ll be there</label>
          <label className="choice"><input type="radio" name="attending" value="no" checked={attending === 'no'} onChange={() => setAttending('no')} />I can’t make it</label>
        </div>
        {err.attending && <p className="error mt-2">{err.attending}</p>}
        {attending === 'yes' && full && (status === 'pending' || status === 'declined') && <p className="mt-3 font-semibold text-accent">The yacht is at its limit, so you’ll join the waitlist. We’ll reach out if a seat opens.</p>}
      </fieldset>
      {F('name', 'Full name', { defaultValue: guest?.name, autoComplete: 'name', maxLength: 120, required: true })}
      <div className="grid gap-6 sm:grid-cols-2">
        {F('email', 'Email', { type: 'email', defaultValue: guest?.email, autoComplete: 'email', maxLength: 254, required: true })}
        {F('phone', 'Mobile phone', { type: 'tel', defaultValue: guest?.phone, autoComplete: 'tel', maxLength: 40, required: true })}
      </div>
      {attending !== 'no' && <>
        {F('dietary', 'Dietary restrictions or allergies', { defaultValue: guest?.dietary, maxLength: 1000 }, true)}
        {F('song', 'A song that gets you dancing', { defaultValue: guest?.song, maxLength: 200, placeholder: 'Song and artist' }, true)}
      </>}
      <div>
        <label className="label" htmlFor="r-message">A birthday message for Lisa <span className="font-normal text-muted">(optional, private)</span></label>
        <textarea id="r-message" name="message" className="field" defaultValue={guest?.message} maxLength={4000} />
      </div>
      <p className="text-sm text-muted">Your invitation is for you alone. Plus-ones need the host’s approval.</p>
      <p role="alert" className="error empty:hidden">{state && !state.ok ? state.error : ''}</p>
      <div className="flex flex-wrap gap-3">
        <button className="btn min-w-48" disabled={pending || preview}>{preview ? 'RSVP is off in preview' : pending ? 'Sending…' : status === 'pending' ? 'Send my RSVP' : 'Update my RSVP'}</button>
        {status !== 'pending' && <button type="button" className="btn btn-quiet" onClick={() => setEditing(false)}>Keep it as is</button>}
      </div>
    </form>
  )
}
