import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Invitation } from '@/components/invitation'
import { getEventRow, ready } from '@/lib/event'
import { loadInvitation } from '@/lib/invitation'
import { requireHost } from '@/lib/session'
import { getWeatherQuickly } from '@/lib/weather'

export default async function Preview() {
  await requireHost('/preview')
  const event = ready(await getEventRow())
  if (!event) redirect('/host#event')
  const [d, weather] = await Promise.all([loadInvitation(event, null), getWeatherQuickly(event)])
  return (
    <>
      <Invitation d={d} weather={weather} preview />
      <Link href="/host" className="btn fixed bottom-5 left-1/2 z-50 -translate-x-1/2 !border-gold !bg-gold !text-navy shadow-xl">Preview. Back to dashboard</Link>
    </>
  )
}
