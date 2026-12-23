'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from 'react'
import { redeemCode } from '@/app/actions'
import { Constellation } from './constellation'
import { Water } from './water'

type Stage = 'sealed' | 'opening' | 'wave' | 'open'

/**
 * The first thing anyone sees. With a personal link it is ready to open;
 * without one it asks for the code. `children` is the invitation itself and is
 * only sent by the server once the guest is recognized.
 */
export function Envelope({ children, guest, date, startOpen, notice, offline }: {
  children?: ReactNode; guest: string | null; date: string | null; startOpen: boolean; notice?: string; offline?: boolean
}) {
  const [stage, setStage] = useState<Stage>(startOpen && children ? 'open' : 'sealed')
  const [state, action, pending] = useActionState(redeemCode, null)
  const reduced = useReducedMotion()
  const main = useRef<HTMLDivElement>(null)
  const known = !!children

  const finish = () => {
    document.cookie = 'lalm_opened=1; path=/; samesite=lax'
    setStage('open')
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }))
  }
  const open = () => (reduced ? finish() : setStage('opening'))

  // Someone who just typed a correct code has already asked to come in.
  useEffect(() => { if (state?.ok && known) open() }, [state, known]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (stage !== 'opening' && stage !== 'wave') return
    const t = setTimeout(stage === 'opening' ? () => setStage('wave') : finish, stage === 'opening' ? 1900 : 1750)
    return () => clearTimeout(t)
  }, [stage])
  useEffect(() => {
    document.documentElement.style.overflow = stage === 'open' ? '' : 'hidden'
    return () => { document.documentElement.style.overflow = '' }
  }, [stage])

  const moving = stage === 'opening' || stage === 'wave'
  return (
    <>
      <div ref={main} tabIndex={-1} inert={stage !== 'open'} aria-hidden={stage !== 'open'} className="outline-none">{children}</div>

      <AnimatePresence>
        {(stage === 'sealed' || stage === 'opening') && (
          <motion.div key="stage" className="tone-ocean fixed inset-0 z-50 overflow-y-auto overflow-x-hidden" exit={{ opacity: 0, transition: { duration: 0.2, delay: 0.55 } }}>
            <img src="/textures/ocean-noon.webp" alt="" className="fixed inset-0 h-full w-full object-cover" />
            <div className="fixed inset-0 bg-ocean/55" />
            <Water className="opacity-25" />

            <div className="relative flex min-h-dvh items-center justify-center px-5 py-6" style={{ perspective: 1600 }}>
              <motion.div
                className="relative w-full max-w-[25rem]"
                animate={moving ? { scale: 1.02, y: 130 } : { scale: 1, y: 0 }}
                transition={{ duration: 1.6, ease: [0.2, 0.7, 0.2, 1] }}
              >
                {/* the card that slides out */}
                <motion.div aria-hidden className="paper absolute inset-x-4 top-3 h-[70%] shadow-xl"
                  animate={moving ? { y: '-38%' } : { y: 0 }} transition={{ delay: 0.75, duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}>
                  <div className="m-3 flex h-[calc(100%-1.5rem)] flex-col items-center border border-gold/60 pt-8 text-ocean">
                    <Constellation className="w-2/5" />
                  </div>
                </motion.div>

                <div className="paper relative flex min-h-[min(38rem,calc(100dvh-3rem))] flex-col shadow-[0_30px_80px_-20px_#0009]" style={{ clipPath: moving ? 'polygon(0 0, 50% 11.5rem, 100% 0, 100% 100%, 0 100%)' : undefined, transition: 'clip-path 0s .55s' }}>
                  <div className="h-[13.5rem] shrink-0" />
                  <div className="flex flex-1 flex-col items-center justify-between px-6 pb-7 text-center text-navy">
                    <div>
                      <p className="text-sm font-semibold tracking-[0.18em] text-ocean">PRIVATE INVITATION</p>
                      <p className="mt-4 font-display text-lg italic text-[#52636a]">{guest ? `${guest}, you’re invited to celebrate` : 'You’re invited to celebrate'}</p>
                      <h1 className="mt-1 font-display leading-none text-navy">
                        <span className="block text-[4.25rem] tracking-[0.04em]">LISA</span>
                        <span className="block text-[1.9rem] tracking-[0.06em]">À LA MER</span>
                      </h1>
                      <p className="mt-3 font-display text-lg text-ocean">A Capricorn Affair at Sea</p>
                      <p className="mt-4 text-sm leading-relaxed text-[#52636a]">Born on Christmas. Celebrated in Paradise.</p>
                      {date && <p className="mt-1 text-sm font-semibold leading-relaxed">{date}<br />Miami, Florida</p>}
                    </div>

                    <div className="tone-day mt-5 w-full !bg-transparent">
                      {offline ? (
                        <p className="font-display text-xl italic text-ocean">Invitations open soon.</p>
                      ) : known ? (
                        <>
                          <button className="btn w-full" onClick={open} disabled={moving}>Open Your Invitation</button>
                          <button className="link mt-2 min-h-11 text-sm text-[#52636a]" onClick={finish} disabled={moving}>Skip the animation</button>
                        </>
                      ) : (
                        <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)) }}>
                          <label htmlFor="code" className="sr-only">Your invitation code</label>
                          <input id="code" name="code" className="field text-center tracking-[0.12em] placeholder:tracking-normal" placeholder="Your invitation code" autoComplete="off" autoCapitalize="characters" spellCheck={false} required aria-describedby="code-msg" />
                          <button className="btn mt-3 w-full" disabled={pending}>{pending ? 'One moment…' : 'Open Your Invitation'}</button>
                          <p id="code-msg" role="status" className="error mt-3 empty:hidden">{(state && !state.ok && state.error) || (!state && notice) || ''}</p>
                        </form>
                      )}
                    </div>
                  </div>
                </div>

                {/* flap and seal */}
                <motion.div aria-hidden className="absolute inset-x-0 top-0 h-[11.5rem] origin-top" style={{ transformStyle: 'preserve-3d' }}
                  animate={moving ? { rotateX: 180 } : { rotateX: 0 }} transition={{ delay: 0.3, duration: 0.8, ease: [0.5, 0, 0.2, 1] }}>
                  <div className="absolute inset-0 drop-shadow-[0_6px_7px_#101b2440]" style={{ backfaceVisibility: 'hidden' }}>
                    <div className="paper h-full w-full brightness-[.97]" style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }} />
                  </div>
                  <div className="absolute inset-0 bg-sea" style={{ backfaceVisibility: 'hidden', transform: 'rotateX(180deg)', clipPath: 'polygon(0 100%, 100% 100%, 50% 0)', backgroundImage: "url('/textures/silk.webp')", backgroundBlendMode: 'multiply', backgroundSize: 'cover' }} />
                </motion.div>
                <motion.div aria-hidden className="wax absolute left-1/2 top-[7.6rem] -ml-[2.4rem] flex h-[4.8rem] w-[4.8rem] items-center justify-center rounded-[48%_52%_50%_50%/52%_48%_53%_47%] font-display text-[2.1rem] text-[#6b4d1c]"
                  style={{ textShadow: '0 1px 0 #f3deb2' }}
                  animate={moving ? { scale: [1, 1.12, 0.85], opacity: [1, 1, 0], rotate: [0, -4, 9] } : {}} transition={{ duration: 0.45 }}>L</motion.div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {(stage === 'opening' || stage === 'wave') && (
        <motion.div aria-hidden className="pointer-events-none fixed inset-x-0 z-[60] h-[150vh]" initial={{ top: '100vh' }}
          animate={{ top: stage === 'wave' ? ['100vh', '-22vh', '-175vh'] : '100vh' }} transition={{ duration: 1.75, times: [0, 0.42, 1], ease: ['easeOut', [0.6, 0, 0.7, 0.4]] }}>
          <Wave className="absolute inset-x-0 -top-[13vh] h-[15vh] text-gold/70" />
          <Wave className="absolute inset-x-0 -top-[9vh] h-[11vh] -scale-x-100 text-ivory" />
          <Wave className="absolute inset-x-0 -top-[6vh] h-[8vh] text-ocean" />
          <div className="absolute inset-0 overflow-hidden bg-ocean"><img src="/textures/ocean-golden.webp" alt="" className="h-full w-full object-cover object-bottom opacity-80" /></div>
          <Wave className="absolute inset-x-0 top-[calc(100%-1px)] h-[9vh] -scale-y-100 text-[#123c4c]" />
          <Wave className="absolute inset-x-0 top-[calc(100%-1px)] h-[13vh] -scale-100 text-ivory/50" />
        </motion.div>
      )}

      {stage === 'opening' && <button className="btn fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 !border-ivory !bg-navy/70 !text-ivory" onClick={finish}>Skip animation</button>}
    </>
  )
}

const Wave = ({ className }: { className: string }) => (
  <svg viewBox="0 0 1200 100" preserveAspectRatio="none" className={className} fill="currentColor"><path d="M0 60C120 10 230 5 360 42s240 50 380 10 260-52 460 8v41H0Z" /></svg>
)
