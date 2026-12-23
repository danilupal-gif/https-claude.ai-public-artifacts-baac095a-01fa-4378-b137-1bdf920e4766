'use client'

import { useRef, type PointerEvent, type ReactNode } from 'react'

/** Leans toward the finger and catches the light, like a foiled card. */
export function Tilt({ children, className = '' }: { children: ReactNode; className?: string }) {
  const card = useRef<HTMLDivElement>(null)
  const set = (x: number, y: number, on: boolean) => {
    const el = card.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.style.transform = on ? `rotateY(${(x - 0.5) * 20}deg) rotateX(${(0.5 - y) * 13}deg) scale(1.02)` : ''
    el.style.setProperty('--x', `${x * 100}%`)
    el.style.setProperty('--y', `${y * 100}%`)
    el.style.setProperty('--foil', on ? '1' : '0')
  }
  const move = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); set((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, true) }
  const rest = () => set(0.5, 0.5, false)
  return (
    <div className={className} style={{ perspective: 1100 }} onPointerMove={move} onPointerDown={move} onPointerLeave={rest} onPointerCancel={rest}>
      <div ref={card} className="relative transition-transform duration-300 ease-out will-change-transform">
        {children}
        <div aria-hidden className="foil pointer-events-none absolute inset-0" />
      </div>
    </div>
  )
}
