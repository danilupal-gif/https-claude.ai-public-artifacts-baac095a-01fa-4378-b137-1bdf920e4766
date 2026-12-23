'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'

const HORIZON = 0.482 // where the sea begins in every one of the bay pictures
const RATIO = 2000 / 1273
const minutes = (label: string) => { const [, h, m, ap] = label.match(/(\d+):(\d+) (AM|PM)/)!; return (Number(h) % 12 + (ap === 'PM' ? 12 : 0)) * 60 + Number(m) }
const label = (t: number) => `${Math.floor(t / 60) % 12 || 12}:${String(t % 60).padStart(2, '0')} ${t < 720 ? 'AM' : 'PM'}`
const ease = (from: number, to: number, t: number) => { const x = Math.min(1, Math.max(0, (t - from) / (to - from))); return x * x * (3 - 2 * x) }

/** The whole afternoon under one thumb: drag the sun from the dock to the way home. */
export function DaySlider({ arrival, departure, returns, sunset, byob, dining }: { arrival: string; departure: string; returns: string; sunset: string; byob: boolean; dining: boolean }) {
  const [start, sail, end, down] = [arrival, departure, returns, sunset].map(minutes)
  const [t, setT] = useState(start)
  const [size, setSize] = useState({ w: 1, h: 1 })
  const stage = useRef<HTMLDivElement>(null)
  const touched = useRef(false)

  useEffect(() => {
    const el = stage.current!
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    // Plays the day through once, then hands over the sun. Stops at the first touch.
    let frame = 0
    const io = new IntersectionObserver(([x]) => {
      if (!x.isIntersecting) return
      io.disconnect()
      if (touched.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      let began = 0
      const step = (now: number) => {
        began ||= now
        if (touched.current) return
        const k = Math.min(1, (now - began) / 6500)
        setT(Math.round(start + (Math.min(end, down - 12) - start) * (k * k * (3 - 2 * k))))
        if (k < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }, { threshold: 0.6 })
    io.observe(el)
    return () => { ro.disconnect(); io.disconnect(); cancelAnimationFrame(frame) }
  }, [start, end, down])

  const move = (e: PointerEvent) => {
    if (e.type === 'pointermove' && !(e.buttons & 1)) return
    touched.current = true
    const r = stage.current!.getBoundingClientRect()
    setT(Math.round(start + (end - start) * Math.min(1, Math.max(0, ((e.clientX - r.left) / r.width - 0.08) / 0.84))))
  }

  const [line, note] =
    t < sail ? ['Be at the dock.', 'Hugs, sunglasses, first photos. Sharp means sharp.']
      : t < sail + 45 ? ['We set sail.', byob ? 'Shoes off, music up, your bottle open.' : 'Shoes off, music up.']
        : t < down - 100 ? ['Salt and sun.', dining ? 'Out on the water, with a table waiting ashore along the way.' : 'Out on the water, nowhere else to be.']
          : t < down - 20 ? ['Golden hour.', 'The light everyone looks good in. Find Lisa, find a camera.']
            : t < end - 3 ? ['Glasses up.', `The sun goes down at ${sunset}. Make a wish for her.`]
              : ['Back at the marina.', 'A little sun-kissed, a little in love with the day.']

  const imgH = Math.max(size.h, size.w / RATIO)
  const sea = (size.h - imgH) / 2 + imgH * HORIZON
  const k = Math.max(0, (t - start) / (down - start))
  const low = ease(0.35, 1, k)
  const noon = Math.min(sea * 0.7, size.w < 768 ? 190 : 250) // just under the headline
  const sunY = noon + (sea - noon) * Math.pow(k, 1.9) + (k > 1 ? (k - 1) * size.h * 1.2 : 0)
  const sunX = size.w * (0.24 + 0.4 * Math.min(1.06, k))
  const color = low > 0.8 ? '#ffb27d' : low > 0.4 ? '#ffe0a6' : '#fffbe9'
  const up = 1 - ease(0.98, 1.05, k)

  return (
    <div ref={stage} onPointerDown={move} onPointerMove={move} className="relative h-svh min-h-[38rem] cursor-grab touch-pan-y select-none overflow-hidden bg-ink text-ivory active:cursor-grabbing">
      {([['day', 1], ['gold', ease(down - 200, down - 85, t)], ['dusk', ease(down - 75, down - 2, t)]] as const).map(([name, opacity]) => <img key={name} src={`/textures/miami-${name}.webp`} alt="" draggable={false} loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ opacity }} />)}

      <div className="absolute inset-0 bg-[linear-gradient(180deg,#0a0e158c_0%,#0a0e1500_34%,#0a0e1500_48%,#0a0e15a6_76%,#0a0e15e6_100%)]" />
      <div aria-hidden className="absolute inset-x-0 top-0 overflow-hidden" style={{ height: sea }}>
        <div className="absolute rounded-full" style={{ left: sunX, top: sunY, width: 74 + low * 34, height: 74 + low * 34, translate: '-50% -50%', background: `radial-gradient(circle, #fffdf4 0 38%, ${color} 72%)`, filter: 'blur(1.5px)', boxShadow: `0 0 70px 30px ${color}b3, 0 0 220px 110px ${color}66`, opacity: up }} />
      </div>
      {/* its path on the water */}
      <div aria-hidden className="absolute mix-blend-screen" style={{ top: sea, bottom: 0, left: sunX, width: 150 + (1 - low) * 160, translate: '-50% 0', opacity: (0.18 + 0.5 * low) * up, background: `linear-gradient(180deg, ${color}, transparent 72%)`, maskImage: 'linear-gradient(90deg, transparent, #000 45%, #000 55%, transparent)', filter: 'blur(9px)' }} />

      <div className="shell pointer-events-none absolute inset-x-0 top-20 md:top-24">
        <h2 className="display">Drag the sun.</h2>
      </div>
      <div className="shell absolute inset-x-0 bottom-24 md:bottom-14">
        <div className="pointer-events-none md:flex md:items-end md:justify-between md:gap-12">
          <p className="nums whitespace-nowrap font-display text-[clamp(4rem,18vw,8.5rem)] leading-[0.9] tracking-[-0.04em]">{label(t).split(' ')[0]}<span className="ml-3 text-[0.32em] tracking-normal">{label(t).split(' ')[1]}</span></p>
          <div className="mt-4 min-h-[6.5rem] md:mt-0 md:min-h-0 md:w-[26rem] md:pb-2"><p className="title italic">{line}</p><p className="mt-2 leading-relaxed text-ivory/85">{note}</p></div>
        </div>
        <input type="range" min={start} max={end} value={t} onPointerDown={(e) => { touched.current = true; e.stopPropagation() }} onPointerMove={(e) => e.stopPropagation()} onChange={(e) => { touched.current = true; setT(Number(e.target.value)) }} aria-label="Time of day" aria-valuetext={`${label(t)}. ${line} ${note}`} className="sun-range mt-5 w-full" />
        <div aria-hidden className="nums flex justify-between text-sm text-ivory/75"><span>{arrival}</span><span>{returns}</span></div>
      </div>
    </div>
  )
}
