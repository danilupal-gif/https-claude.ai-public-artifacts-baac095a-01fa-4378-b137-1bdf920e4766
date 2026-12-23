import { cookies } from 'next/headers'
import { Envelope } from '@/components/envelope'
import { Invitation } from '@/components/invitation'
import { getEventRow, ready } from '@/lib/event'
import { loadInvitation } from '@/lib/invitation'
import { getGuest } from '@/lib/session'
import { longDate } from '@/lib/time'
import { firstName, guestName } from '@/lib/types'
import { getWeatherQuickly } from '@/lib/weather'

export default async function Page({ searchParams }: PageProps<'/'>) {
  const [row, guest, jar, query] = await Promise.all([getEventRow(), getGuest(), cookies(), searchParams])
  const event = ready(row)
  if (!event || !row.published) return <Envelope guest={null} date={null} startOpen={false} offline />

  const date = longDate(event.event_date)
  if (!guest) {
    return <Envelope guest={null} date={date} startOpen={false} notice={query.link ? 'That link is no longer active. Enter your code, or ask the host for a new link.' : undefined} />
  }
  const [d, weather] = await Promise.all([loadInvitation(event, guest), getWeatherQuickly(event)])
  return (
    <Envelope guest={firstName(guestName(guest))} date={date} startOpen={jar.has('lalm_opened')}>
      <Invitation d={d} weather={weather} />
    </Envelope>
  )
}
