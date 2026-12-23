'use client'

import { startTransition, useActionState } from 'react'
import { signIn } from '../actions'

export function LoginForm({ next }: { next: string }) {
  const [r, action, pending] = useActionState(signIn, null)
  return (
    <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)) }} className="mt-8 space-y-5">
      <input type="hidden" name="next" value={next} />
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required className="field" /></div>
      <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required className="field" /></div>
      <button className="btn w-full" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
      <p role="alert" className="error empty:hidden">{r && !r.ok ? r.error : ''}</p>
    </form>
  )
}
