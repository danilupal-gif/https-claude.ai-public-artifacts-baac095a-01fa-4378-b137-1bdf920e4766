'use client'

import { useState } from 'react'

export function CopyButton({ text, label, copied = 'Copied', className = 'btn btn-quiet' }: { text: string; label: string; copied?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState('done') } catch { setState('failed') }
    setTimeout(() => setState('idle'), 2400)
  }
  return <button type="button" className={className} onClick={copy}><span aria-live="polite">{state === 'done' ? copied : state === 'failed' ? 'Press and hold to copy' : label}</span></button>
}
