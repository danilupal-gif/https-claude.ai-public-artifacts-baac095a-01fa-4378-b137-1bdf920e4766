import 'server-only'
import { getEventRow, ready, type ReadyEvent } from './event'
import { getGuest, getHost, type Host } from './session'
import type { Guest } from './types'

/** Who may see the full invitation: an invited guest once it's published, or a host at any time. */
export async function viewer(): Promise<{ event: ReadyEvent; guest: Guest | null; host: Host | null } | null> {
  const [row, guest] = await Promise.all([getEventRow(), getGuest()])
  const event = ready(row)
  if (!event) return null
  if (guest && row.published) return { event, guest, host: null }
  const host = await getHost()
  return host ? { event, guest: null, host } : null
}

export const denied = () => new Response('This is a private invitation.', { status: 403 })
