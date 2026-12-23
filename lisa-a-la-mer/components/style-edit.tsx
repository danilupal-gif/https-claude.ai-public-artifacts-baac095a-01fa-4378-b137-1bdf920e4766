'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { useState, type ReactNode } from 'react'

const DYES = [['Seafoam', '#cfe0c6'], ['Pearl', '#f3ecdc'], ['Champagne', '#d6bb8c'], ['Ocean', '#1c5a74'], ['Midnight', '#22313d'], ['Hibiscus', '#a8262b']] as const

type Look = { id: string; name: string; note: string; dye: number; fabric: 'silk' | 'linen'; pieces: string[] }
const GOLD = 'url(#gold)'

// `id` matches the photo slot the host can fill for each look.
const HERS: Look[] = [
  { id: 'style_1', name: 'The slip', note: 'Bias-cut silk, bare shoulders, nothing but gold. Wear it like you were already on your way out.', dye: 5, fabric: 'silk', pieces: ['Flowing resort dress', 'Gold cuff', 'Tinted sunglasses'] },
  { id: 'style_2', name: 'The set', note: 'Breezy linen, shirt open over a bikini top, wide-leg trousers tied low. Lisa’s own signature.', dye: 0, fabric: 'linen', pieces: ['Matching linen separates', 'Silk headscarf', 'Bikini underneath'] },
  { id: 'style_3', name: 'The dip', note: 'A sculpted swimsuit under something sheer and floor-skimming. The sun does the rest.', dye: 4, fabric: 'silk', pieces: ['Elegant swimsuit', 'Sheer cover-up', 'Body chain'] },
  { id: 'style_4', name: 'The caftan', note: 'Yards of movement for when the breeze picks up. Slicked hair, big earrings, zero effort.', dye: 2, fabric: 'silk', pieces: ['Satin caftan', 'Statement earrings', 'Flat gold sandals'] },
]
const HIS: Look[] = [
  { id: 'style_5', name: 'The Riviera', note: 'An open-collar linen shirt and relaxed trousers. Roll the cuffs, lose the socks.', dye: 1, fabric: 'linen', pieces: ['Open-collar linen shirt', 'Relaxed trousers', 'Soft-soled loafers'] },
  { id: 'style_6', name: 'The Capri', note: 'A fine-knit polo with tailored shorts. A good watch and better sunglasses.', dye: 3, fabric: 'linen', pieces: ['Knit polo', 'Tailored shorts', 'A proper watch'] },
  { id: 'style_7', name: 'The golden hour', note: 'Swim shorts by day, a silk shirt over the top as the light turns. Dinner-ready in one button.', dye: 4, fabric: 'silk', pieces: ['Silk camp shirt', 'Swim shorts', 'A light layer'] },
]

/** A length of cloth in the chosen color, or the host's photograph once there is one. */
function Cloth({ look, dye, photo }: { look: Look; dye: number; photo?: string }) {
  if (photo) return <img src={`${photo}&w=1200`} alt={`${look.name}: ${look.pieces.join(', ').toLowerCase()}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
  return (
    <div className="absolute inset-0 transition-colors duration-700" style={{ backgroundColor: DYES[dye][1] }}>
      <img src="/textures/silk.webp" alt="" loading="lazy" className={`absolute inset-0 h-full w-full scale-125 object-cover ${look.fabric === 'silk' ? 'opacity-55 mix-blend-hard-light' : 'opacity-35 mix-blend-hard-light'}`} style={{ rotate: `${(Number(look.id.slice(-1)) % 4) * 90}deg` }} />
      {look.fabric === 'linen' && <div className="absolute inset-0 mix-blend-multiply" style={{ backgroundImage: 'url(/textures/linen.webp)', backgroundSize: '520px' }} />}
      <div className="absolute inset-0 transition-colors duration-700" style={{ backgroundColor: DYES[dye][1], mixBlendMode: 'color' }} />
      <div aria-hidden className="palm -right-[8%] -top-[4%] aspect-square w-[125%] opacity-45" />
    </div>
  )
}

export function StyleEdit({ dressCode, photos }: { dressCode: string | null; photos: Record<string, string> }) {
  const [who, setWho] = useState<'hers' | 'his'>('hers')
  const [index, setIndex] = useState(0)
  const looks = who === 'hers' ? HERS : HIS
  const look = looks[index]
  const [dye, setDye] = useState<number>(HERS[0].dye)
  const pick = (w: 'hers' | 'his', i: number) => { setWho(w); setIndex(i); setDye((w === 'hers' ? HERS : HIS)[i].dye) }

  return (
    <div>
      <div className="split grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
        <h2 className="display">Dress Like You’re Somewhere Expensive.</h2>
        <div>
          {dressCode
            ? <><p className="title">The dress code</p><p className="lede mt-2">{dressCode}</p></>
            : <><p className="title italic">Elevated Miami Resort Chic</p><p className="lede mt-2">Consider this inspiration for now. Lisa will confirm the official dress code and colors.</p></>}
        </div>
      </div>

      <div className="mt-14 grid gap-4 md:grid-cols-[1.25fr_1fr] md:gap-6">
        <div className="relative aspect-[4/5] overflow-hidden bg-ivory md:aspect-auto md:min-h-[42rem]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={look.name} className="absolute inset-0 overflow-hidden" initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} exit={{ opacity: 0.99 }} transition={{ duration: 0.8, ease: [0.6, 0, 0.2, 1] }}>
              <Cloth look={look} dye={dye} photo={photos[look.id]} />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex min-w-0 flex-col justify-between gap-10 bg-field p-6 sm:p-9">
          <fieldset>
            <legend className="sr-only">Whose looks</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['hers', 'his'] as const).map((w) => <label key={w} className="choice !min-h-12"><input type="radio" name="who" checked={who === w} onChange={() => pick(w, 0)} />{w === 'hers' ? 'For her' : 'For him'}</label>)}
            </div>
          </fieldset>

          <div aria-live="polite" className="min-h-[19rem]">
            <h3 className="font-display text-[clamp(2.25rem,5vw,3.25rem)] italic leading-none">{look.name}</h3>
            <p className="mt-4 text-lg leading-relaxed text-muted">{look.note}</p>
            <ul className="mt-5">{look.pieces.map((p) => <li key={p} className="border-t border-rule py-2.5 font-display text-lg">{p}</li>)}</ul>
          </div>

          {!photos[look.id] && <fieldset>
            <legend className="label">Try it in <span className="font-normal text-muted">{DYES[dye][0]}</span></legend>
            <div className="flex flex-wrap gap-2 sm:gap-3">
              {DYES.map(([name, hex], i) => (
                <label key={name} title={name} className="relative h-10 w-10 cursor-pointer sm:h-11 sm:w-11 rounded-full border border-rule ring-fg ring-offset-4 ring-offset-field has-[:checked]:ring-1 has-[:focus-visible]:ring-2" style={{ background: hex }}>
                  <input type="radio" name="dye" className="absolute inset-0 cursor-pointer opacity-0" checked={dye === i} onChange={() => setDye(i)} aria-label={name} />
                </label>
              ))}
            </div>
          </fieldset>}

          <div className="flex flex-wrap gap-x-5 border-t border-rule pt-4">
            {looks.map((l, i) => <button key={l.name} onClick={() => pick(who, i)} aria-pressed={i === index} className={`min-h-11 text-[.9375rem] ${i === index ? 'font-semibold underline decoration-accent underline-offset-8' : 'text-muted hover:text-fg'}`}>{l.name}</button>)}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
        <svg width="0" height="0" className="absolute" aria-hidden><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f3deb2" /><stop offset=".5" stopColor="#c5a572" /><stop offset="1" stopColor="#8a6a35" /></linearGradient></svg>
        <Finish title="Sunglasses" note="Oversized, tinted, unbothered.">
          <path d="M8 34q2-9 28-9t30 9q-1 28-29 28T8 34ZM86 34q2-9 28-9t30 9q-1 28-29 28T86 34Z" fill="#2c4a45" fillOpacity=".82" stroke={GOLD} strokeWidth="2.6" /><path d="M65 33q11-8 22 0" fill="none" stroke={GOLD} strokeWidth="2.6" /><path d="M18 34q8-5 18-5" stroke="#fff" strokeOpacity=".5" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </Finish>
        <Finish title="Gold, always" note="Hoops, cuffs, a body chain.">
          <circle cx="46" cy="48" r="29" fill="none" stroke={GOLD} strokeWidth="6" /><circle cx="108" cy="48" r="29" fill="none" stroke={GOLD} strokeWidth="6" /><circle cx="46" cy="16" r="3.4" fill={GOLD} /><circle cx="108" cy="16" r="3.4" fill={GOLD} />
        </Finish>
        <Finish title="A silk scarf" note="For your hair, your bag, the breeze.">
          <path d="M20 20Q70 6 130 22Q122 52 134 78Q84 92 22 76Q34 48 20 20Z" fill="#cfe0c6" /><path d="M32 29Q74 18 119 30Q113 52 121 71Q82 80 35 68Q43 48 32 29Z" fill="none" stroke="#073f58" strokeWidth="2" /><path d="M36 62Q60 34 78 50T116 38" stroke="#fffaf0" strokeWidth="9" strokeOpacity=".6" fill="none" strokeLinecap="round" />
        </Finish>
        <Finish title="Flat, soft soles" note="Easy on the deck. Leave the stilettos ashore.">
          <path d="M30 12c20-6 32 14 29 38-2 20-3 40-16 40S23 70 20 48C18 28 20 15 30 12ZM122 12c-20-6-32 14-29 38 2 20 3 40 16 40s20-20 23-42c2-20 0-33-10-36Z" fill="#d9bf94" stroke="#7a5c2a" strokeOpacity=".5" /><path d="M20 46Q36 30 38 18Q46 32 60 44M132 46Q116 30 114 18Q106 32 92 44" fill="none" stroke={GOLD} strokeWidth="5" strokeLinecap="round" />
        </Finish>
      </div>
    </div>
  )
}

const Finish = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (
  <figure className="flex flex-col bg-field p-5">
    <svg viewBox="0 0 152 98" className="mx-auto my-5 h-24 w-full max-w-44 drop-shadow-[2px_5px_5px_#2b221440]" aria-hidden>{children}</svg>
    <figcaption><span className="title !text-xl">{title}</span><span className="mt-1 block text-sm leading-relaxed text-muted">{note}</span></figcaption>
  </figure>
)
