import Link from 'next/link'
import { Act } from '@/components/host-ui'
import { requireHost } from '@/lib/session'
import { hostClient } from '@/lib/supabase'
import { guestName, type Guest } from '@/lib/types'
import { setCheckedIn } from '../../actions'

/** Opened by scanning a boarding pass with a phone camera while signed in as a host. */
export default async function CheckIn({ params }: PageProps<'/host/check-in/[token]'>) {
  const { token } = await params
  await requireHost(`/host/check-in/${token}`)
  const valid = /^[0-9a-f-]{36}$/.test(token)
  const { data: g } = valid ? await (await hostClient()).from('guests').select('*').eq('pass_token', token).maybeSingle<Guest>() : { data: null }
  const ok = g?.rsvp_status === 'confirmed'
  return (
    <main className={`${ok ? 'tone-ocean' : 'tone-dusk'} flex min-h-dvh flex-col items-center justify-center px-6 text-center`}>
      {ok ? (
        <>
          <p className="title italic text-accent">{g.checked_in_at ? `Already aboard since ${new Date(g.checked_in_at).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })}` : 'On the list'}</p>
          <h1 className="display mt-3">{guestName(g)}</h1>
          <p className="mt-4 tracking-[0.1em]">{g.confirmation_no}</p>
          {g.dietary && <p className="mt-3 text-muted">Dietary: {g.dietary}</p>}
          <div className="mt-10">{g.checked_in_at ? <Act run={setCheckedIn.bind(null, g.id, false)}>Undo check-in</Act> : <Act run={setCheckedIn.bind(null, g.id, true)} className="btn min-w-60 !min-h-16 text-lg">Welcome aboard</Act>}</div>
        </>
      ) : <><h1 className="display">Not on the list.</h1><p className="lede mt-5">{g ? `${guestName(g)} doesn’t have a confirmed seat.` : 'This boarding pass isn’t valid.'}</p></>}
      <Link href="/host" className="link mt-10 py-3">Back to the dashboard</Link>
    </main>
  )
}
