// pnpm seed [folder]   (default: ./private)
// Loads event.json and, if present, hero.jpg and yacht.jpg into Supabase.
// Always leaves the invitation offline; publish from the dashboard. Set "date_confirmed": true
// in event.json once the host has confirmed the date, or confirm it in the dashboard.
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { check, db } from './env.mjs'

const dir = process.argv[2] ?? 'private'
const event = JSON.parse(readFileSync(path.join(dir, 'event.json'), 'utf8'))
event.published = false
check(await db.from('event').update(event).eq('id', 1), 'Saving event details')
console.log('Event details saved.')
for (const slot of ['hero', 'yacht']) {
  const file = path.join(dir, `${slot}.jpg`)
  if (!existsSync(file)) continue
  const to = `site/${slot}-${randomUUID()}.jpg`
  check(await db.storage.from('private').upload(to, readFileSync(file), { contentType: 'image/jpeg' }), `Uploading ${slot}`)
  check(await db.from('site_media').upsert({ slot, path: to, mime: 'image/jpeg', updated_at: new Date().toISOString() }), `Saving ${slot}`)
  console.log(`${slot}.jpg uploaded privately.`)
}
