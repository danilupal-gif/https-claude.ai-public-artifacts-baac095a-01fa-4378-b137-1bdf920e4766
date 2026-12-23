import { denied, viewer } from '@/lib/access'
import { buildIcs } from '@/lib/ics'

export async function GET() {
  const v = await viewer()
  if (!v) return denied()
  return new Response(buildIcs(v.event), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="lisa-a-la-mer.ics"', 'Cache-Control': 'private, no-store' },
  })
}
