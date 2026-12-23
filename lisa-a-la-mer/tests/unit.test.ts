import { describe, expect, it } from 'vitest'
import { cell } from '@/lib/csv'
import { fill, phaseAt, ready } from '@/lib/event'
import { buildIcs } from '@/lib/ics'
import { sniff } from '@/lib/media'
import { toE164 } from '@/lib/messaging'
import { reminderDate } from '@/lib/reminders'
import { clock, daysBetween, longDate, zonedDate, zonedToUtc } from '@/lib/time'
import type { EventRow } from '@/lib/types'
import { eventHours, forecastHours, gridSeries, overlapping, seasonalHours, summarize, sunsetAt, type Series } from '@/lib/weather'

const e = ready({
  event_date: '2027-01-10', arrival_time: '12:30:00', departure_time: '13:00:00', return_time: '18:00:00', rsvp_deadline: '2027-01-02',
  timezone: 'America/New_York', address_line1: '1 Dock Street', address_line2: 'Miami, Florida', latitude: 25.744, longitude: -80.17,
} as EventRow)!

describe('Eastern Time', () => {
  it('puts arrival at 12:30 PM in Miami no matter where the server is', () => {
    expect(e.arrivalAt.toISOString()).toBe('2027-01-10T17:30:00.000Z')
    expect(e.returnAt.toISOString()).toBe('2027-01-10T23:00:00.000Z')
    expect(longDate('2027-01-10')).toBe('Sunday, January 10, 2027')
    expect(clock('12:30:00')).toBe('12:30 PM')
    expect(clock('00:05')).toBe('12:05 AM')
  })
  it('keeps RSVPs open through the end of January 2', () => expect(e.rsvpClosesAt.toISOString()).toBe('2027-01-03T05:00:00.000Z'))
  it('handles daylight saving', () => expect(zonedToUtc('2027-07-04', '12:30', 'America/New_York').toISOString()).toBe('2027-07-04T16:30:00.000Z'))
  it('knows the local date near midnight', () => expect(zonedDate(new Date('2027-01-03T04:59:00Z'), 'America/New_York')).toBe('2027-01-02'))
  it('moves through the day', () => {
    expect(['2027-01-10T17:29:59Z', '2027-01-10T17:30:00Z', '2027-01-10T18:00:00Z', '2027-01-10T23:00:00Z'].map((t) => phaseAt(e, new Date(t)))).toEqual(['before', 'arrival', 'sailing', 'after'])
  })
  it('schedules reminders', () => {
    expect((['rsvp_soon', 'rsvp_day', 'week_before', 'day_before', 'event_morning'] as const).map((k) => reminderDate(k, e))).toEqual(['2026-12-30', '2027-01-02', '2027-01-03', '2027-01-09', '2027-01-10'])
    expect(daysBetween('2026-12-23', '2027-01-10')).toBe(18)
  })
})

describe('calendar file', () => {
  const ics = buildIcs(e, new Date('2026-12-23T00:00:00Z'))
  it('starts at arrival, not departure', () => { expect(ics).toContain('DTSTART:20270110T173000Z'); expect(ics).toContain('DTEND:20270110T230000Z') })
  it('escapes commas and folds long lines', () => {
    expect(ics).toContain('LOCATION:1 Dock Street\\, Miami\\, Florida')
    for (const l of ics.split('\r\n')) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75)
  })
})

describe('weather', () => {
  const hours = eventHours(e)
  const series = (date: string, hole = -1) => {
    const time = Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, '0')}:00`)
    const v = (base: number) => time.map((_, h) => (h === hole ? null : base + h))
    return { time, temperature_2m: v(60), apparent_temperature: v(59), relative_humidity_2m: v(50), wind_speed_10m: v(1), wind_gusts_10m: v(5), precipitation_probability: v(0), precipitation: time.map((_, h) => (h === 14 ? 0.2 : 0)), weather_code: time.map((_, h) => (h === 16 ? 80 : 1)), uv_index: v(0) } as unknown as Series
  }
  it('covers exactly the guest window', () => expect(hours).toEqual([12, 13, 14, 15, 16, 17, 18]))
  it('reads the right hours of the right day', () => {
    const f = forecastHours(series('2027-01-10'), hours, '2027-01-10')
    expect(f.map((h) => h.time)).toEqual(['12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM'])
    expect(summarize(f)).toMatchObject({ temp: 78, tempLow: 72, gust: 23, code: 80 })
    expect(forecastHours(series('2027-01-09'), hours, '2027-01-10')).toEqual([])
  })
  it('drops an hour with missing data instead of guessing', () => expect(forecastHours(series('2027-01-10', 15), hours, '2027-01-10')).toHaveLength(6))
  it('averages past years and never invents a UV index', () => {
    const s = seasonalHours([series('2025-01-10'), series('2026-01-10')], hours)
    expect(s[2]).toMatchObject({ time: '2 PM', temp: 74, rain: 100, uv: null })
    expect(s[3].rain).toBe(0)
  })
  it('reads National Weather Service spans in local time and US units', () => {
    const span = (value: number) => ({ values: [{ validTime: '2027-01-10T17:00:00+00:00/PT2H', value }, { validTime: '2027-01-10T19:00:00+00:00/P1DT0H', value: value + 1 }] })
    const s = gridSeries({ temperature: span(25), apparentTemperature: span(25), relativeHumidity: span(70), windSpeed: span(16.09344), windGust: span(32.18688), probabilityOfPrecipitation: span(10) }, '2027-01-10', 'America/New_York')
    const f = forecastHours(s, hours, '2027-01-10')
    expect(f).toHaveLength(7)
    expect(f[0]).toMatchObject({ time: '12 PM', temp: 77, wind: 10, gust: 20, rain: 10, uv: null, code: null })
    expect(f[2]).toMatchObject({ time: '2 PM', temp: 79, rain: 11 })
    expect(s.temperature_2m[11]).toBeNull() // before the first span: no guess
  })
  it('knows sunset in Miami', () => expect(sunsetAt(e)).toMatch(/^5:4[678] PM$/)) // 5:47 by hand from the solar declination
  it('shows only advisories that touch our hours', () => {
    const a = (event: string, onset: string, ends: string) => ({ properties: { event, onset, ends, headline: '', areaDesc: '' } })
    expect(overlapping([a('Small Craft Advisory', '2027-01-10T10:00:00-05:00', '2027-01-10T20:00:00-05:00'), a('Gale Warning', '2027-01-08T10:00:00-05:00', '2027-01-09T10:00:00-05:00')], e.arrivalAt, e.returnAt).map((x) => x.event)).toEqual(['Small Craft Advisory'])
  })
})

describe('safety', () => {
  it('defuses spreadsheet formulas', () => { expect(cell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`); expect(cell('Ana, Jr.')).toBe('"Ana, Jr."') })
  it('recognizes files by content', () => {
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(sniff(new TextEncoder().encode('<html><script>'))).toBeNull()
    expect(sniff(new TextEncoder().encode('\0\0\0\x18ftypheic'))).toBeNull()
    expect(sniff(new TextEncoder().encode('\0\0\0\x18ftypqt  '))).toBe('video/quicktime')
  })
  it('dials US numbers and rejects nonsense', () => expect(['(305) 555-0100', '1 305 555 0100', '+44 20 7946 0958', '555', null].map(toE164)).toEqual(['+13055550100', '+13055550100', '+442079460958', null, null]))
  it('fills known tokens and leaves the rest', () => expect(fill('{arrival} {departure} {huh}', e)).toBe('12:30 PM 1:00 PM {huh}'))
})
