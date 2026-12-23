import 'server-only'
import { unstable_cache } from 'next/cache'
import { getTimes } from 'suncalc'
import type { ReadyEvent } from './event'
import { clockAt, daysBetween, zonedDate, zonedToUtc } from './time'

// Open-Meteo (forecast + ERA5 archive, no key needed) and the National Weather
// Service (official marine alerts). Both are called only from the server.

export const FORECAST_DAYS = 15 // Open-Meteo publishes 16 days counting today
export type Source = 'Open-Meteo' | 'National Weather Service'
export const EARLY_LOOK_DAYS = 7 // beyond this, hourly detail is a rough outlook

export interface Hour {
  time: string // "1 PM"
  temp: number; feels: number; code: number | null; rain: number
  wind: number; gust: number; humidity: number; uv: number | null
}
export interface Summary { temp: number; tempLow: number; feels: number; rain: number; wind: number; gust: number; humidity: number; uv: number | null; code: number | null }
export interface Alert { event: string; headline: string; area: string; url: string }

export type Weather =
  | { kind: 'forecast'; source: Source; early: boolean; opensOn: string; hours: Hour[]; summary: Summary; sunset: string; updatedAt: string; alerts: Alert[] | null }
  | { kind: 'seasonal'; years: [number, number]; opensOn: string; hours: Hour[]; summary: Summary; sunset: string }
  | { kind: 'unavailable'; opensOn: string; sunset: string }

const VARS = ['temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'wind_speed_10m', 'wind_gusts_10m'] as const
const UNITS = { temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch' }

export type Series = Record<string, (number | null)[]> & { time: string[] }

async function getJson(url: string, headers?: HeadersInit) {
  const res = await fetch(url, { headers, cache: 'no-store', signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`)
  return res.json()
}

const hourOf = (iso: string) => Number(iso.slice(11, 13))
const label = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

/** Whole hours that cover the guest window, e.g. 12:30–18:00 → 12…18. */
export function eventHours(e: Pick<ReadyEvent, 'arrival_time' | 'return_time'>): number[] {
  const from = Number(e.arrival_time.slice(0, 2))
  const [h, m] = e.return_time.split(':').map(Number)
  const to = m > 0 ? Math.min(23, h + 1) : h
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

export function summarize(hours: Hour[]): Summary {
  const max = (k: 'temp' | 'feels' | 'rain' | 'wind' | 'gust') => Math.max(...hours.map((h) => h[k]))
  const uv = hours.map((h) => h.uv).filter((v): v is number => v !== null)
  const codes = hours.map((h) => h.code).filter((v): v is number => v !== null)
  return {
    temp: max('temp'), tempLow: Math.min(...hours.map((h) => h.temp)), feels: max('feels'), rain: max('rain'),
    wind: max('wind'), gust: max('gust'), humidity: Math.round(mean(hours.map((h) => h.humidity))),
    uv: uv.length ? Math.max(...uv) : null,
    code: codes.length ? Math.max(...codes) : null, // WMO codes rise with severity
  }
}

export function forecastHours(s: Series, wanted: number[], date: string): Hour[] {
  const hours: Hour[] = []
  s.time.forEach((t, i) => {
    if (t.slice(0, 10) !== date || !wanted.includes(hourOf(t))) return
    const v = (k: string) => s[k]?.[i] ?? null
    const need = [...VARS, 'precipitation_probability'].map(v)
    if (need.some((x) => x === null)) return // never fill a gap with a guess
    const [temp, feels, humidity, wind, gust, rain] = need.map((x) => Math.round(x!))
    const uv = v('uv_index')
    hours.push({ time: label(hourOf(t)), temp, feels, humidity, wind, gust, rain, code: v('weather_code'), uv: uv === null ? null : Math.round(uv) })
  })
  return hours
}

/** Averages the same hours across many past Januaries. "rain" is the share of those hours with measurable rain. */
export function seasonalHours(all: Series[], wanted: number[]): Hour[] {
  return wanted.flatMap((h) => {
    const rows = all.flatMap((s) => s.time.flatMap((t, i) => (hourOf(t) === h ? [[...VARS, 'precipitation'].map((k) => s[k]?.[i] ?? null)] : [])))
      .filter((r): r is number[] => r.every((x) => x !== null))
    if (!rows.length) return []
    const [temp, feels, humidity, wind, gust] = VARS.map((_, k) => Math.round(mean(rows.map((r) => r[k]))))
    return [{ time: label(h), temp, feels, humidity, wind, gust, rain: Math.round((rows.filter((r) => r[5] >= 0.01).length / rows.length) * 100), code: null, uv: null }]
  })
}

export function sunsetAt(e: Pick<ReadyEvent, 'arrivalAt' | 'latitude' | 'longitude' | 'timezone'>): string {
  // Suncalc needs only the day and place; precise to about a minute.
  return clockAt(new Date(getTimes(e.arrivalAt, e.latitude ?? 25.74, e.longitude ?? -80.17).sunset!), e.timezone)
}

async function fetchForecast(lat: number, lon: number, date: string, tz: string) {
  const q = new URLSearchParams({
    latitude: String(lat), longitude: String(lon), timezone: tz, start_date: date, end_date: date, ...UNITS,
    hourly: [...VARS, 'precipitation_probability', 'weather_code', 'uv_index'].join(','),
  })
  const data = await getJson(`https://api.open-meteo.com/v1/forecast?${q}`)
  return { hourly: data.hourly as Series, at: new Date().toISOString() }
}

const NWS = { 'User-Agent': 'private-event-invitation', Accept: 'application/geo+json' }
type Layer = { values: { validTime: string; value: number | null }[] }

/** The National Weather Service publishes each value for a span ("…T17:00:00+00:00/PT2H"). Spread it over local hours. */
export function gridSeries(p: Record<string, Layer | undefined>, date: string, tz: string): Series {
  const time = Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, '0')}:00`)
  const read = (layer: Layer | undefined, convert = (x: number) => x) => time.map((t) => {
    const at = zonedToUtc(date, t.slice(11), tz).getTime()
    const hit = layer?.values.find(({ validTime }) => {
      const [from, span] = validTime.split('/')
      const [, d, h] = span.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?.*)?$/) ?? []
      const start = Date.parse(from)
      return at >= start && at < start + (Number(d ?? 0) * 24 + Number(h ?? 0)) * 3_600_000
    })
    return hit?.value == null ? null : convert(hit.value)
  })
  const f = (c: number) => c * 1.8 + 32
  const mph = (k: number) => k / 1.609344
  return {
    time, temperature_2m: read(p.temperature, f), apparent_temperature: read(p.apparentTemperature, f), relative_humidity_2m: read(p.relativeHumidity),
    wind_speed_10m: read(p.windSpeed, mph), wind_gusts_10m: read(p.windGust, mph), precipitation_probability: read(p.probabilityOfPrecipitation),
  } as unknown as Series
}

/** Second source for the final week, if Open-Meteo is down or over its shared daily limit. */
async function fetchNws(lat: number, lon: number, date: string, tz: string) {
  const point = await getJson(`https://api.weather.gov/points/${lat.toFixed(4)},${lon.toFixed(4)}`, NWS)
  const grid = await getJson(point.properties.forecastGridData, NWS)
  return { hourly: gridSeries(grid.properties, date, tz), at: new Date().toISOString() }
}

async function fetchPastYear(lat: number, lon: number, start: string, end: string, tz: string) {
  const q = new URLSearchParams({
    latitude: String(lat), longitude: String(lon), timezone: tz, start_date: start, end_date: end, ...UNITS,
    hourly: [...VARS, 'precipitation'].join(','),
  })
  return (await getJson(`https://archive-api.open-meteo.com/v1/archive?${q}`)).hourly as Series
}

/** The two weeks around the date in each of the last ten years. Every year is cached alone, so a hiccup never costs more than one. */
async function fetchSeasonal(lat: number, lon: number, date: string, tz: string) {
  const year = Number(date.slice(0, 4))
  const years = Array.from({ length: 10 }, (_, i) => year - 10 + i)
  const shift = (y: number, d: number) => new Date(Date.UTC(y, Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + d)).toISOString().slice(0, 10)
  const load = unstable_cache(fetchPastYear, ['past-year'], { revalidate: 60 * 60 * 24 * 90 })
  const settled = await Promise.allSettled(years.map((y) => load(lat, lon, shift(y, -7), shift(y, 7), tz)))
  const missing = settled.find((r) => r.status === 'rejected')
  if (missing) throw missing.reason // all ten or nothing: the page names the years it averages
  return { series: settled.map((r) => (r as PromiseFulfilledResult<Series>).value), years: [years[0], years[9]] as [number, number] }
}

export function overlapping(features: { properties: Record<string, string | null> }[], from: Date, to: Date): Alert[] {
  const seen = new Set<string>()
  return features.flatMap(({ properties: p }) => {
    const start = Date.parse(p.onset ?? p.effective ?? '')
    const end = Date.parse(p.ends ?? p.expires ?? '')
    if (!(start < to.getTime() && end > from.getTime()) || seen.has(p.event ?? '')) return []
    seen.add(p.event ?? '')
    return [{ event: p.event ?? 'Weather alert', headline: p.headline ?? '', area: p.areaDesc ?? '', url: 'https://www.weather.gov/mfl/' }]
  })
}

async function fetchAlerts(lat: number, lon: number, zones: string) {
  const [marine, land] = await Promise.all([
    getJson(`https://api.weather.gov/alerts/active?zone=${encodeURIComponent(zones)}`, NWS),
    getJson(`https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`, NWS),
  ])
  return [...marine.features, ...land.features] as { properties: Record<string, string | null> }[]
}

export async function getWeather(e: ReadyEvent, now = new Date()): Promise<Weather> {
  const lat = e.latitude ?? 25.74
  const lon = e.longitude ?? -80.17
  const daysOut = daysBetween(zonedDate(now, e.timezone), e.event_date)
  const opensOn = new Date(Date.parse(`${e.event_date}T12:00:00Z`) - FORECAST_DAYS * 86_400_000).toISOString().slice(0, 10)
  const sunset = sunsetAt(e)
  const wanted = eventHours(e)

  if (daysOut <= FORECAST_DAYS) {
    // Refresh faster as the day approaches: 3 h, then hourly, then every 10 minutes.
    const revalidate = daysOut > EARLY_LOOK_DAYS ? 10_800 : daysOut > 1 ? 3600 : 600
    const sources = [['Open-Meteo', fetchForecast], ['National Weather Service', fetchNws]] as const
    for (const [source, load] of sources) {
      try {
        const { hourly, at } = await unstable_cache(load, ['forecast', source], { revalidate })(lat, lon, e.event_date, e.timezone)
        const hours = forecastHours(hourly, wanted, e.event_date)
        if (hours.length < wanted.length) continue // a partial day would hide the hours that matter
        const alerts = await unstable_cache(fetchAlerts, ['alerts'], { revalidate: 600 })(lat, lon, e.marine_zones)
          .then((f) => overlapping(f, e.arrivalAt, e.returnAt)).catch((err) => { console.error('alerts', err); return null })
        return { kind: 'forecast', source, early: daysOut > EARLY_LOOK_DAYS, opensOn, hours, summary: summarize(hours), sunset, updatedAt: at, alerts }
      } catch (err) { console.error('forecast', source, err) }
    }
  }
  try {
    const { series, years } = await fetchSeasonal(lat, lon, e.event_date, e.timezone)
    const hours = seasonalHours(series, wanted)
    if (hours.length) return { kind: 'seasonal', years, opensOn, hours, summary: summarize(hours), sunset }
  } catch (err) { console.error('seasonal', err) }
  return { kind: 'unavailable', opensOn, sunset }
}

/** For page loads: a slow weather service must never hold up the invitation. The page asks again once it is open. */
export function getWeatherQuickly(e: ReadyEvent): Promise<Weather> {
  const opensOn = new Date(Date.parse(`${e.event_date}T12:00:00Z`) - FORECAST_DAYS * 86_400_000).toISOString().slice(0, 10)
  return Promise.race([
    getWeather(e),
    new Promise<Weather>((done) => setTimeout(done, 1500, { kind: 'unavailable', opensOn, sunset: sunsetAt(e) })),
  ])
}
