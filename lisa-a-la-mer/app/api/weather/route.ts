import { denied, viewer } from '@/lib/access'
import { getWeather } from '@/lib/weather'

export async function GET() {
  const v = await viewer()
  return v ? Response.json(await getWeather(v.event), { headers: { 'Cache-Control': 'private, no-store' } }) : denied()
}
