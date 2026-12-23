import { denied } from '@/lib/access'
import { getEventRow, ready } from '@/lib/event'
import { GRAPHICS, type GraphicKind } from '@/lib/graphics'
import { getHost } from '@/lib/session'

export async function GET(req: Request, ctx: RouteContext<'/api/graphics/[kind]'>) {
  if (!(await getHost())) return denied()
  const { kind } = await ctx.params
  const event = ready(await getEventRow())
  if (!event || !Object.hasOwn(GRAPHICS, kind)) return new Response('Not found', { status: 404 })
  const png = await GRAPHICS[kind as GraphicKind].make(event)
  const save = new URL(req.url).searchParams.has('save')
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, no-store', 'Content-Disposition': `${save ? 'attachment' : 'inline'}; filename="lisa-a-la-mer-${kind}.png"` },
  })
}
