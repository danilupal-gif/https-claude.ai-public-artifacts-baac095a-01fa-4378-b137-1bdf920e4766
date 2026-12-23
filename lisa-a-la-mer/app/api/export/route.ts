import { denied } from '@/lib/access'
import { cell } from '@/lib/csv'
import { inviteLink } from '@/lib/messaging'
import { getHost } from '@/lib/session'
import { hostClient } from '@/lib/supabase'
import type { Guest, Song } from '@/lib/types'

export async function GET() {
  if (!(await getHost())) return denied()
  const db = await hostClient()
  const [{ data: guests, error }, { data: songs }] = await Promise.all([
    db.from('guests').select('*').order('full_name').returns<Guest[]>(), db.from('songs').select('*').returns<Song[]>(),
  ])
  if (error) return new Response('Could not export', { status: 500 })
  const rows = [
    ['Guest', 'Name on RSVP', 'Status', 'Email', 'Phone', 'Dietary', 'Songs', 'Confirmation', 'Responded', 'Checked in', 'Invitation link'],
    ...guests.map((g) => [g.full_name, g.rsvp_name, g.rsvp_status, g.email, g.phone, g.dietary,
      songs?.filter((s) => s.guest_id === g.id).map((s) => s.title).join('; '), g.confirmation_no, g.responded_at, g.checked_in_at, inviteLink(g)]),
  ]
  return new Response('\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="lisa-a-la-mer-guests.csv"', 'Cache-Control': 'private, no-store' },
  })
}
