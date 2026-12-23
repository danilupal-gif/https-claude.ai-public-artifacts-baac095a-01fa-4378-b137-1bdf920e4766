'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Hour, Weather } from '@/lib/weather'

const describe = (code: number | null) =>
  code === null ? null : code === 0 ? 'Clear' : code <= 2 ? 'Mostly sunny' : code === 3 ? 'Cloudy' : code <= 48 ? 'Foggy' : code <= 57 ? 'Drizzle' : code <= 67 ? 'Rain' : code <= 77 ? 'Wintry mix' : code <= 82 ? 'Showers' : code >= 95 ? 'Thunderstorms' : 'Mixed'

function Glyph({ code }: { code: number | null }) {
  const c = code ?? 0
  const sun = c <= 2, cloud = c >= 1, wet = c >= 51 && c < 95, storm = c >= 95
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      {sun && <><circle cx={cloud ? 14 : 20} cy={cloud ? 14 : 20} r="6" fill="#C5A572" stroke="none" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M0-9.5V-12.5" transform={`translate(${cloud ? 14 : 20} ${cloud ? 14 : 20}) rotate(${a})`} stroke="#9a7738" />)}</>}
      {cloud && <path d="M13 30h15a6 6 0 0 0 .6-11.9A8.5 8.5 0 0 0 12.4 20 5.1 5.1 0 0 0 13 30Z" fill="var(--bg)" />}
      {wet && <path d="m16 33-1.5 4M22 33l-1.5 4M28 33l-1.5 4" />}
      {storm && <path d="m21 31-3 4h4l-2 4" stroke="#9a7738" />}
    </svg>
  )
}

const uvWord = (n: number) => (n <= 2 ? 'low' : n <= 5 ? 'moderate' : n <= 7 ? 'high' : 'very high')
const day = (iso: string) => new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`))

export function Forecast({ initial, date, window: win, note }: { initial: Weather; date: string; window: string; note: string | null }) {
  const [w, setW] = useState(initial)
  const [busy, setBusy] = useState(false)
  const refresh = useCallback(async () => {
    setBusy(true)
    try { const r = await fetch('/api/weather'); if (r.ok) setW(await r.json()) } catch { /* keep the last reading; its timestamp says how old it is */ } finally { setBusy(false) }
  }, [])
  const missing = initial.kind === 'unavailable'
  useEffect(() => {
    const first = missing ? setTimeout(refresh, 0) : undefined
    const t = setInterval(() => { if (!document.hidden) void refresh() }, 10 * 60_000)
    const onShow = () => { if (!document.hidden) void refresh() }
    document.addEventListener('visibilitychange', onShow)
    return () => { clearTimeout(first); clearInterval(t); document.removeEventListener('visibilitychange', onShow) }
  }, [refresh, missing])

  const live = w.kind === 'forecast'
  const soon = Date.parse(`${w.opensOn}T12:00:00Z`) > Date.now()
  return (
    <div>
      <div className="split grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-end">
        <h2 className="display">The Forecast at Sea</h2>
        <div>
          <p className="inline-block border border-accent px-3 py-1.5 text-sm font-semibold text-accent">
            {live ? (w.early ? 'Early outlook, still likely to shift' : 'Live forecast') : w.kind === 'seasonal' ? `Typical early January, not a forecast` : 'Forecast not available yet'}
          </p>
          <p className="lede mt-4">
            {live ? `${date}, ${win}, right at our dock.${w.early ? ' It sharpens up in the final week.' : ''}`
              : w.kind === 'seasonal' ? `These are averages for the same hours in the two weeks around our date, ${w.years[0]} to ${w.years[1]}. ${soon ? `The real forecast appears here on ${day(w.opensOn)}.` : 'The live forecast can’t be reached just now, so please check back shortly.'}`
              : `We couldn’t reach the weather service just now. ${soon ? `The real forecast appears here on ${day(w.opensOn)}.` : 'Please check back shortly.'}`}
          </p>
        </div>
      </div>

      {live && w.alerts && w.alerts.length > 0 && (
        <div role="alert" className="mt-10 border-l-4 border-[#b3402e] bg-field p-5">
          {w.alerts.map((a) => <p key={a.event} className="py-1"><strong>{a.event}.</strong> {a.headline} <a className="link" href={a.url} target="_blank" rel="noreferrer">National Weather Service</a></p>)}
        </div>
      )}

      {w.kind !== 'unavailable' ? (
        <>
          <div className="nums mt-14 flex flex-wrap items-end gap-x-14 gap-y-8">
            <div className="font-display text-[clamp(7rem,24vw,15rem)] leading-[0.8] tracking-[-0.04em]">{w.summary.temp}°</div>
            <div className="pb-1">
              {live && w.summary.code !== null && <p className="title">{describe(w.summary.code)}</p>}
              <p className="mt-2 text-lg text-muted">Feels like {w.summary.feels}°, dipping to {w.summary.tempLow}°</p>
            </div>
          </div>
          <dl className="nums mt-12 grid grid-cols-2 gap-x-8 gap-y-7 border-t border-rule pt-8 md:grid-cols-3 lg:grid-cols-6">
            <Stat k={live ? 'Chance of rain' : 'Hours with rain'} v={`${w.summary.rain}%`} />
            <Stat k={live ? 'Wind' : 'Average wind'} v={`${w.summary.wind} mph`} />
            <Stat k={live ? 'Gusts' : 'Average gusts'} v={`${w.summary.gust} mph`} />
            <Stat k="Humidity" v={`${w.summary.humidity}%`} />
            <Stat k="UV index" v={w.summary.uv === null ? '—' : String(w.summary.uv)} sub={w.summary.uv === null ? (live ? 'not available' : 'comes with the forecast') : uvWord(w.summary.uv)} />
            <Stat k="Sunset" v={w.sunset} />
          </dl>
          <Hours hours={w.hours} live={live} />
        </>
      ) : <dl className="mt-12 border-t border-rule pt-8"><Stat k="Sunset" v={w.sunset} /></dl>}

      <div className="mt-14 grid gap-10 border-t border-rule pt-10 lg:grid-cols-2">
        <div>
          <h3 className="title">Bring with you</h3>
          <ul className="mt-5 space-y-3 leading-relaxed">
            <li><strong>Sunscreen.</strong> Water doubles the sun, even in January. Reapply on board.</li>
            <li><strong>Sunglasses.</strong> Polarized if you have them. The glare is real.</li>
            <li><strong>A light layer.</strong> {w.kind !== 'unavailable' && w.summary.tempLow < 68 ? `It can slip to ${w.summary.tempLow}° by the end, and it’s breezier out there.` : 'It cools down once the sun drops and the breeze picks up.'}</li>
            <li><strong>Flat, soft-soled shoes.</strong> Kind to the deck and steady underfoot.</li>
          </ul>
        </div>
        <div className="text-muted">
          <p className="title text-fg">The captain has the final say.</p>
          <p className="mt-4 leading-relaxed">Whatever this page shows, the captain decides whether conditions are safe for boating.</p>
          {note && <p className="mt-4 font-semibold text-fg">{note}</p>}
          {live && <p className="mt-4 leading-relaxed">{w.alerts === null ? 'Marine advisories couldn’t be checked just now.' : w.alerts.length === 0 ? 'No National Weather Service advisories are posted for our hours on the water.' : ''}</p>}
          {live && <p className="mt-6 text-sm" suppressHydrationWarning>Last updated {new Date(w.updatedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York' })} ET</p>}
          <button className="link mt-1 min-h-11 text-sm font-semibold text-fg" onClick={refresh} disabled={busy}>{busy ? 'Checking…' : 'Check again'}</button>
          <p className="mt-1 text-sm">Weather data by {live && w.source === 'National Weather Service'
            ? <a className="link" href="https://www.weather.gov/mfl/" target="_blank" rel="noreferrer">National Weather Service</a>
            : <a className="link" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>}</p>
        </div>
      </div>
    </div>
  )
}

const Stat = ({ k, v, sub }: { k: string; v: string; sub?: string }) => (
  <div><dt className="text-sm text-muted">{k}</dt><dd className="mt-1 whitespace-nowrap font-display text-[1.75rem] leading-tight">{v}</dd>{sub && <dd className="text-sm text-muted">{sub}</dd>}</div>
)

function Hours({ hours, live }: { hours: Hour[]; live: boolean }) {
  return (
    <div className="nums mt-12 -mx-5 overflow-x-auto px-5" tabIndex={0} role="region" aria-label="Hour by hour">
      <table className="w-full min-w-[40rem] text-center">
        <caption className="sr-only">Hour by hour, {live ? 'forecast' : 'historical averages'}</caption>
        <thead><tr><td />{hours.map((h) => <th key={h.time} scope="col" className="pb-3 text-sm font-semibold">{h.time}</th>)}</tr></thead>
        <tbody>
          {live && hours.some((h) => h.code !== null) && <tr><th scope="row" className="sr-only">Conditions</th>{hours.map((h) => <td key={h.time} className="pb-2"><div className="flex justify-center"><Glyph code={h.code} /></div><span className="sr-only">{describe(h.code)}</span></td>)}</tr>}
          <Row label="Temp" big cells={hours.map((h) => `${h.temp}°`)} />
          <Row label="Feels" cells={hours.map((h) => `${h.feels}°`)} />
          <Row label="Rain" cells={hours.map((h) => `${h.rain}%`)} />
          <Row label="Wind" cells={hours.map((h) => `${h.wind}`)} />
          <Row label="Gusts" cells={hours.map((h) => `${h.gust}`)} />
        </tbody>
      </table>
    </div>
  )
}
const Row = ({ label, cells, big }: { label: string; cells: string[]; big?: boolean }) => (
  <tr className="border-t border-rule"><th scope="row" className="py-3 pr-4 text-left text-sm font-normal text-muted">{label}</th>{cells.map((c, i) => <td key={i} className={big ? 'py-3 font-display text-2xl' : 'py-3'}>{c}</td>)}</tr>
)
