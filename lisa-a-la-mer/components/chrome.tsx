'use client'

import { useEffect, useRef, useState } from 'react'

const LINKS = [['#voyage', 'The voyage'], ['#dock', 'The dock'], ['#forecast', 'Forecast'], ['#style', 'Style'], ['#rsvp', 'RSVP'], ['#gifts', 'Gifts'], ['#music', 'Music'], ['#letters', 'Love letters'], ['#gallery', 'Gallery'], ['#faq', 'Good to know']] as const

/** The day in miniature: a small sun crosses from arrival to return as you scroll. */
export function Header({ from, to, music }: { from: string; to: string; music: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <header className="no-print fixed inset-x-0 top-0 z-40 bg-gradient-to-b from-ink/90 to-ink/45 text-ivory backdrop-blur-sm">
      <div className="shell flex h-14 items-center gap-5">
        <a href="#top" className="font-display text-lg tracking-[0.04em]" aria-label="Lisa à la Mer, back to top">L<span className="italic">à</span>M</a>
        <div aria-hidden className="nums flex flex-1 items-center gap-3 text-xs text-ivory/85">
          <span className="whitespace-nowrap">{from}</span>
          <div className="relative h-px flex-1 bg-ivory/35">
            <div className="absolute inset-x-1.5 inset-y-0"><span className="sun-run absolute left-0 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ffb199] shadow-[0_0_16px_5px_#ff6f55b3]" /></div>
          </div>
          <span className="whitespace-nowrap">{to}</span>
        </div>
        <SoundToggle track={music} />
        <button className="-mr-3 min-h-11 px-3 text-sm font-semibold" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">Menu</button>
      </div>
      <dialog ref={dialog} className="tone-wine m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto p-0 sm:ml-auto sm:max-w-md backdrop:bg-ink/70" onClick={(e) => { if (e.target === dialog.current || (e.target as HTMLElement).closest('a')) dialog.current?.close() }}>
        <div className="flex min-h-full flex-col px-7 pb-10 pt-3">
          <button className="ml-auto min-h-11 px-2 text-sm font-semibold" onClick={() => dialog.current?.close()}>Close</button>
          <nav aria-label="Sections" className="my-auto flex flex-col">
            {LINKS.map(([href, label]) => <a key={href} href={href} className="py-2 font-display text-[2.1rem] italic hover:text-accent">{label}</a>)}
          </nav>
        </div>
      </dialog>
    </header>
  )
}

/** Off until tapped. Plays the host's track if there is one, otherwise the sea itself, synthesized on the spot. */
function SoundToggle({ track }: { track: string | null }) {
  const [on, setOn] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  async function toggle() {
    if (on) { stop.current?.(); stop.current = null; setOn(false); return }
    try {
      stop.current = track ? await playTrack(track) : await playSea()
      setOn(true)
    } catch { setOn(false) }
  }
  const label = track ? 'music' : 'ocean sounds'
  return (
    <button onClick={toggle} aria-pressed={on} aria-label={`${on ? 'Turn off' : 'Play'} ${label}`} title={`${on ? 'Turn off' : 'Play'} ${label}`} className="-mr-2 flex h-11 w-11 items-center justify-center">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
        <path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5Z" strokeLinejoin="round" />
        {on ? <path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
      </svg>
    </button>
  )
}

async function playTrack(src: string) {
  const audio = new Audio(src)
  audio.loop = true
  audio.volume = 0.5
  await audio.play()
  return () => audio.pause()
}

async function playSea() {
  const ctx = new AudioContext()
  await ctx.resume()
  const noise = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate)
  const d = noise.getChannelData(0)
  let b = 0
  for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.2 }
  const master = ctx.createGain()
  master.gain.setValueAtTime(0, ctx.currentTime)
  master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 2)
  master.connect(ctx.destination)
  // Two sets of swells, out of step, so it never sounds like a loop.
  for (const [period, freq, level] of [[9, 520, 0.5], [13.5, 900, 0.28]]) {
    const src = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true, loopStart: 0, loopEnd: 6, playbackRate: freq / 700 })
    const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: freq })
    const gain = new GainNode(ctx, { gain: level })
    const swell = new OscillatorNode(ctx, { frequency: 1 / period })
    const depth = new GainNode(ctx, { gain: level * 0.8 })
    const open = new GainNode(ctx, { gain: freq * 0.5 })
    swell.connect(depth).connect(gain.gain)
    swell.connect(open).connect(filter.frequency)
    src.connect(filter).connect(gain).connect(master)
    src.start(); swell.start()
  }
  return () => { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.2); setTimeout(() => void ctx.close(), 900) }
}

/** Keeps the RSVP one thumb away on phones until the form itself is on screen. */
export function RsvpBar({ label }: { label: string }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const seen = new Map<Element, boolean>()
    const io = new IntersectionObserver((xs) => { for (const x of xs) seen.set(x.target, x.isIntersecting); setShow(![...seen.values()].some(Boolean)) })
    for (const id of ['top', 'rsvp']) { const el = document.getElementById(id); if (el) io.observe(el) }
    return () => io.disconnect()
  }, [])
  return (
    <div className={`no-print fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] transition-transform duration-300 md:hidden ${show ? '' : 'translate-y-[120%]'}`} inert={!show}>
      <a href="#rsvp" className="btn w-full !border-ivory !bg-ivory !text-ink shadow-[0_12px_40px_#0a0e1599]">{label}</a>
    </div>
  )
}
