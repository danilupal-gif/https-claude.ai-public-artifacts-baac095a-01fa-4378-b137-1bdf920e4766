import { line, stars } from '@/lib/capricorn'

export function Constellation({ className = '', title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 100 70" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d={line} fill="none" stroke="currentColor" strokeWidth=".3" opacity=".55" />
      {stars.map((s) => <circle key={s.name} cx={s.x} cy={s.y} r={s.r} fill="currentColor" />)}
    </svg>
  )
}
