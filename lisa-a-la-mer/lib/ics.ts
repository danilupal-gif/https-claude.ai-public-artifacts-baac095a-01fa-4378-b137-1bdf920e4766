import 'server-only'
import type { ReadyEvent } from './event'
import { address } from './event'
import { clock } from './time'

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

// RFC 5545: lines are at most 75 octets, continued with a leading space.
function fold(line: string) {
  const out: string[] = []
  let cur = ''
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) { out.push(cur); cur = '' }
    cur += ch
  }
  return [...out, cur].join('\r\n ')
}

const description = (e: ReadyEvent) =>
  `Be at the dock by ${clock(e.arrival_time)} SHARP.\nThe yacht departs at ${clock(e.departure_time)} and will not wait. Back at the marina at ${clock(e.return_time)}.\nAllow extra time for traffic, parking and finding the dock.`

/** Starts at the mandatory arrival time, not departure. Instants are UTC, so every calendar converts correctly. */
export function buildIcs(e: ReadyEvent, now = new Date()): string {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lisa a la Mer//Invitation//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', 'UID:lisa-a-la-mer@invitation', `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(e.arrivalAt)}`, `DTEND:${stamp(e.returnAt)}`,
    `SUMMARY:${esc(`Lisa à la Mer: at the dock ${clock(e.arrival_time)} SHARP`)}`,
    `LOCATION:${esc(address(e))}`, `DESCRIPTION:${esc(description(e))}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Tomorrow: Lisa à la Mer', 'TRIGGER:-P1D', 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Head to the dock. The yacht waits for no one.', 'TRIGGER:-PT2H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n'
}

export function googleCalendarUrl(e: ReadyEvent) {
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE', text: `Lisa à la Mer: at the dock ${clock(e.arrival_time)} SHARP`,
    dates: `${stamp(e.arrivalAt)}/${stamp(e.returnAt)}`, location: address(e), details: description(e),
  })}`
}
