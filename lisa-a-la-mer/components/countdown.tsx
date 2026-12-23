'use client'

import { useSyncExternalStore } from 'react'

const tick = (cb: () => void) => { const t = setInterval(cb, 1000); return () => clearInterval(t) }
const useNow = () => useSyncExternalStore(tick, () => Math.floor(Date.now() / 1000), () => null)

const split = (s: number) => ({ days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 })
const secs = (iso: string) => Math.floor(Date.parse(iso) / 1000)

export function HeroCountdown({ arrival }: { arrival: string }) {
  const now = useNow()
  if (now === null) return <span>&nbsp;</span>
  const left = secs(arrival) - now
  if (left <= 0) return <span>Today is the day</span>
  const t = split(left)
  return <span className="nums">{t.days} days, {String(t.hours).padStart(2, '0')}:{String(t.minutes).padStart(2, '0')}:{String(t.seconds).padStart(2, '0')} to go</span>
}

export function Countdown({ arrival, departure, returns, arrivalLabel, departureLabel, date }: { arrival: string; departure: string; returns: string; arrivalLabel: string; departureLabel: string; date: string }) {
  const now = useNow()
  if (now !== null && now >= secs(arrival)) {
    const [head, sub] = now < secs(departure)
      ? ['It’s time. Meet us at the dock.', `We set sail at ${departureLabel}, with or without you.`]
      : now < secs(returns) ? ['We’ve set sail.', 'Five hours of sun, sea and Lisa. Phones out, paparazzi.'] : ['What a day.', 'Thank you for sailing with Lisa.']
    return <div role="status"><h2 className="display">{head}</h2><p className="lede mt-6">{sub}</p></div>
  }
  const t = now === null ? null : split(secs(arrival) - now)
  return (
    <div>
      <h2 className="display">Until We Set Sail</h2>
      <div role="timer" aria-label={`Counting down to ${arrivalLabel} on ${date}`} className="nums mt-12 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
        {(['days', 'hours', 'minutes', 'seconds'] as const).map((k) => (
          <div key={k}>
            <div className="-ml-[0.06em] font-display text-[clamp(5rem,12vw,10rem)] leading-[0.9] tracking-[-0.03em]">{t ? String(t[k]).padStart(k === 'days' ? 1 : 2, '0') : '–'}</div>
            <div className="mt-3 text-base text-muted">{t?.[k] === 1 ? k.slice(0, -1) : k}</div>
          </div>
        ))}
      </div>
      <p className="lede mt-12">Counting down to <strong className="text-fg">{arrivalLabel}</strong> in Miami on {date}. That’s when you need to be at the dock, not when we leave it.</p>
    </div>
  )
}
