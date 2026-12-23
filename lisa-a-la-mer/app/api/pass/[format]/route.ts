import { PDFDocument } from 'pdf-lib'
import { denied, viewer } from '@/lib/access'
import { guestPass } from '@/lib/graphics'
import { getHost } from '@/lib/session'
import { admin } from '@/lib/supabase'
import type { Guest } from '@/lib/types'

/** /api/pass/png and /api/pass/pdf for the signed-in guest. Hosts may add ?guest=<id>. */
export async function GET(req: Request, ctx: RouteContext<'/api/pass/[format]'>) {
  const { format } = await ctx.params
  if (format !== 'png' && format !== 'pdf') return new Response('Not found', { status: 404 })
  const v = await viewer()
  if (!v) return denied()
  const params = new URL(req.url).searchParams
  let guest = v.guest
  const other = params.get('guest')
  if (other) {
    if (!(await getHost())) return denied()
    guest = (await admin().from('guests').select('*').eq('id', other).maybeSingle<Guest>()).data
  }
  if (guest?.rsvp_status !== 'confirmed' || !guest.confirmation_no) return new Response('A boarding pass is issued once the host approves your RSVP.', { status: 403 })

  const png = await guestPass(v.event, guest)
  const save = params.has('save')
  if (save && !other) await admin().from('guests').update({ pass_saved_at: new Date().toISOString() }).eq('id', guest.id)
  let body = new Uint8Array(png)
  if (format === 'pdf') {
    const pdf = await PDFDocument.create()
    pdf.setTitle('Lisa à la Mer: VIP boarding pass')
    const page = pdf.addPage([405, 720])
    page.drawImage(await pdf.embedPng(png), { x: 0, y: 0, width: 405, height: 720 })
    body = new Uint8Array(await pdf.save())
  }
  return new Response(body, {
    headers: {
      'Content-Type': format === 'pdf' ? 'application/pdf' : 'image/png', 'Cache-Control': 'private, no-store',
      'Content-Disposition': `${save ? 'attachment' : 'inline'}; filename="lisa-a-la-mer-boarding-pass.${format}"`,
    },
  })
}
