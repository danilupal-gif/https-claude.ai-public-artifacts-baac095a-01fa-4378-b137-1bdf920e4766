'use client'

import { useRouter } from 'next/navigation'
import { startTransition, useActionState, useEffect, useState, useTransition, type ReactNode } from 'react'
import type { ActionResult } from '@/lib/types'
import { beginSlotUpload, clearSlot, finishSlotUpload } from '@/app/host/actions'
import { put } from './upload'

export const Note = ({ r }: { r: ActionResult<unknown> | null }) => <p role="status" className={`mt-2 text-sm empty:hidden ${r?.ok ? 'font-semibold text-ocean' : 'error !text-sm'}`}>{r ? (r.ok ? r.message : r.error) : ''}</p>

const TOAST = 'host-toast'
/** Approving a guest re-renders their row, so confirmations live here instead of beside the button. */
export function Toasts() {
  const [text, setText] = useState('')
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const show = (e: Event) => { setText((e as CustomEvent<string>).detail); clearTimeout(t); t = setTimeout(() => setText(''), 7000) }
    window.addEventListener(TOAST, show)
    return () => { window.removeEventListener(TOAST, show); clearTimeout(t) }
  }, [])
  return <div role="status" className="pointer-events-none fixed inset-x-4 bottom-5 z-50 flex justify-center">{text && <p className="max-w-xl bg-navy px-6 py-4 font-semibold text-ivory shadow-2xl">{text}</p>}</div>
}

/** Runs a server action from a button, with optional confirmation, and reports the real result. */
export function Act({ run, children, confirm, className = 'btn btn-quiet !min-h-11 !px-4 !py-2 text-sm', disabled }: { run: () => Promise<ActionResult>; children: ReactNode; confirm?: string; className?: string; disabled?: boolean }) {
  const [pending, start] = useTransition()
  const [r, setR] = useState<ActionResult | null>(null)
  return (
    <span className="inline-flex flex-col">
      <button type="button" className={className} disabled={pending || disabled} onClick={() => {
        if (confirm && !window.confirm(confirm)) return
        start(async () => { try { const x = await run(); setR(x); if (x.ok && x.message) window.dispatchEvent(new CustomEvent(TOAST, { detail: x.message })) } catch { setR({ ok: false, error: 'That didn’t go through. Check your connection and try again.' }) } })
      }}>{pending ? 'One moment…' : children}</button>
      {r && !r.ok && <Note r={r} />}
    </span>
  )
}

export function SaveForm({ action, children, label = 'Save', reset }: { action: (prev: unknown, fd: FormData) => Promise<ActionResult>; children: ReactNode; label?: string; reset?: boolean }) {
  const [r, run, pending] = useActionState(action, null)
  const [key, setKey] = useState(0)
  return (
    <form key={key} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(async () => { run(fd) }) }}>
      {children}
      <div className="mt-5 flex flex-wrap items-center gap-4"><button className="btn !min-h-11" disabled={pending}>{pending ? 'Saving…' : label}</button>{reset && r?.ok && <button type="button" className="link min-h-11 text-sm" onClick={() => setKey(key + 1)}>Add another</button>}</div>
      <Note r={r} />
    </form>
  )
}

export function Field({ name, label, value, type = 'text', hint, rows, ...rest }: { name: string; label: string; value?: string | number | null; type?: string; hint?: string; rows?: number } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value'>) {
  return (
    <div>
      <label className="label !mb-1" htmlFor={`f-${name}`}>{label}</label>
      {hint && <p className="mb-2 text-sm text-muted">{hint}</p>}
      {rows ? <textarea id={`f-${name}`} name={name} defaultValue={value ?? ''} rows={rows} className="field !min-h-0" />
        : <input id={`f-${name}`} name={name} type={type} defaultValue={value ?? ''} className="field" {...rest} />}
    </div>
  )
}

export function SlotUpload({ slot, label, hint, url, audio }: { slot: string; label: string; hint: string; url: string | null; audio?: boolean }) {
  const router = useRouter()
  const [state, setState] = useState<string | null>(null)
  const [r, setR] = useState<ActionResult<unknown> | null>(null)
  async function pick(file: File | undefined) {
    if (!file) return
    setR(null); setState('Uploading…')
    try {
      const mime = file.type === 'audio/x-m4a' ? 'audio/mp4' : file.type
      const start = await beginSlotUpload(slot, mime, file.size)
      if (!start.ok) return setR(start)
      await put(start.data!.url, file, mime, (p) => setState(`Uploading ${Math.round(p * 100)}%`))
      setR(await finishSlotUpload(slot, start.data!.path, mime))
      router.refresh()
    } catch { setR({ ok: false, error: 'The upload was interrupted. Please try again.' }) } finally { setState(null) }
  }
  return (
    <div className="border border-rule bg-field p-4">
      <p className="font-semibold">{label}</p><p className="mt-1 text-sm text-muted">{hint}</p>
      {url && !audio && <img src={`${url}&w=480`} alt={`Current: ${label}`} className="mt-3 h-40 w-full bg-bg object-contain" />}
      {url && audio && <audio controls src={url} className="mt-3 w-full" />}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="btn btn-quiet !min-h-11 cursor-pointer !px-4 !py-2 text-sm has-[:focus-visible]:outline-2">
          <input type="file" className="sr-only" accept={audio ? 'audio/mpeg,audio/mp4,audio/x-m4a' : 'image/jpeg,image/png,image/webp'} disabled={!!state} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />{state ?? (url ? 'Replace' : 'Upload')}
        </label>
        {url && <Act run={() => clearSlot(slot)} confirm={`Remove “${label}” from the invitation?`} className="link min-h-11 text-sm">Remove</Act>}
      </div>
      <Note r={r} />
    </div>
  )
}
