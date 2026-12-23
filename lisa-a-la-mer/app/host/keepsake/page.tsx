import Link from 'next/link'
import { Constellation } from '@/components/constellation'
import { requireHost } from '@/lib/session'
import { hostClient } from '@/lib/supabase'
import type { Message } from '@/lib/types'
import { PrintButton } from './print'

const HEAD = { wish: 'A birthday wish', memory: 'A favorite memory', compliment: 'A compliment', private: 'Just between us' }

/** Lisa's book of letters, meant to be read long after the party. Prints as a booklet. */
export default async function Keepsake() {
  await requireHost('/host/keepsake')
  const { data, error } = await (await hostClient()).from('messages').select('*').order('created_at').returns<Message[]>()
  if (error) throw new Error(error.message)
  return (
    <main className="tone-day paper min-h-dvh pb-24">
      <div className="no-print shell flex items-center justify-between py-4 text-sm font-semibold"><Link href="/host" className="link py-3">Dashboard</Link><PrintButton /></div>
      <header className="shell py-16 text-center"><Constellation className="mx-auto w-full max-w-sm text-accent" /><h1 className="display mt-6">Love Letters to Lisa</h1></header>
      {data.length === 0 && <p className="text-center text-muted">The first letter will appear here.</p>}
      <div className="mx-auto max-w-2xl px-6">
        {data.map((m) => (
          <article key={m.id} className="break-inside-avoid border-t border-rule py-14">
            <h2 className="title italic text-accent">{HEAD[m.kind]}</h2>
            {m.media_id && <img src={`/api/media/${m.media_id}`} alt={`Photograph from ${m.author_name}`} className="mt-6 max-h-[32rem] w-auto max-w-full border-8 border-white shadow-lg" />}
            <p className="mt-6 whitespace-pre-wrap font-display text-2xl leading-relaxed [overflow-wrap:anywhere]">{m.body}</p>
            <p className="mt-7 font-semibold">{m.author_name}</p>
          </article>
        ))}
      </div>
    </main>
  )
}
