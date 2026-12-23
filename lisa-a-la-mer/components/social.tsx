'use client'

import { useRouter } from 'next/navigation'
import { startTransition, useActionState, useRef, useState, type FormEvent } from 'react'
import { requestSong, sendLetter } from '@/app/actions'
import type { GalleryItem, InvitationData } from '@/lib/invitation'
import { GENRES, type MessageKind } from '@/lib/types'
import { ACCEPT_IMAGES, ACCEPT_MEDIA, uploadMedia } from './upload'

export function Songs({ songs, preview }: { songs: InvitationData['songs']; preview: boolean }) {
  const [state, action, pending] = useActionState(requestSong, null)
  const [genre, setGenre] = useState('')
  return (
    <div>
      <form action={(fd) => { if (!preview) action(fd) }}>
        <input type="hidden" name="genre" value={genre} />
        <div role="group" aria-label="Genre, optional" className="border-t border-rule">
          {GENRES.map((g) => (
            <button key={g} type="button" aria-pressed={genre === g} onClick={() => setGenre(genre === g ? '' : g)} className={`flex min-h-16 w-full items-center justify-between gap-4 border-b border-rule text-left font-display text-3xl transition-[color,padding] duration-300 hover:text-accent md:text-4xl ${genre === g ? 'pl-4 italic text-accent' : ''}`}>
              {g}<span aria-hidden className={`eq ${genre === g ? 'opacity-100' : 'opacity-0'}`}><i /><i /><i /><i /></span>
            </button>
          ))}
        </div>
        <label className="label mt-8" htmlFor="song">{genre ? `Your ${genre} request` : 'Your song request'}</label>
        <input id="song" name="title" className="field" maxLength={180} placeholder="Song and artist" required />
        <button className="btn mt-4 w-full sm:w-auto" disabled={pending || preview}>{pending ? 'Sending…' : 'Send a song request'}</button>
        <p role="status" className={`mt-3 empty:hidden ${state?.ok ? 'font-semibold' : 'error'}`}>{state ? (state.ok ? state.message : state.error) : ''}</p>
      </form>
      {songs.length > 0 && (
        <ul className="mt-10 border-t border-rule">
          {songs.map((s) => <li key={s.id} className="flex items-baseline justify-between gap-6 border-b border-rule py-4"><span className="title !text-xl [overflow-wrap:anywhere]">{s.title}</span><span className="shrink-0 text-sm text-muted">{s.approved ? 'On the list' : 'You requested this'}</span></li>)}
        </ul>
      )}
    </div>
  )
}

const KINDS: [MessageKind, string, string][] = [
  ['wish', 'A birthday wish', 'Lisa, here’s to you…'],
  ['memory', 'A favorite memory', 'Remember that time we…'],
  ['compliment', 'A compliment', 'What I love most about you is…'],
  ['private', 'Something private', 'Just between us…'],
]

export function Letters({ letters, preview }: { letters: InvitationData['letters']; preview: boolean }) {
  const router = useRouter()
  const [kind, setKind] = useState<MessageKind>('wish')
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (preview || progress !== null) return
    const el = e.currentTarget
    const body = String(new FormData(el).get('body') ?? '')
    if (!body.trim()) return setResult({ ok: false, text: 'Write a few words first.' })
    setResult(null); setProgress(0)
    let mediaId = ''
    if (file) {
      const up = await uploadMedia(file, 'letter', '', setProgress)
      if ('error' in up) { setProgress(null); return setResult({ ok: false, text: up.error }) }
      mediaId = up.id
    }
    try {
      const r = await sendLetter({ kind, body, mediaId })
      setResult({ ok: r.ok, text: r.ok ? r.message! : r.error })
      if (r.ok) { el.reset(); setFile(null); startTransition(() => router.refresh()) }
    } catch { setResult({ ok: false, text: 'Your letter didn’t send. Check your connection and try again.' }) }
    setProgress(null)
  }
  return (
    <div>
      <form onSubmit={submit} className="tone-day paper p-6 shadow-2xl sm:p-10">
        <fieldset>
          <legend className="label">What would you like to send?</legend>
          <div className="grid grid-cols-2 gap-2">
            {KINDS.map(([k, label]) => <label key={k} className="choice !min-h-12 text-sm"><input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />{label}</label>)}
          </div>
        </fieldset>
        <label htmlFor="letter" className="sr-only">Your letter</label>
        <textarea id="letter" name="body" maxLength={4000} rows={7} className="mt-6 w-full resize-y bg-transparent font-display text-xl italic leading-[2.1rem] outline-none placeholder:text-[#52636a]/80 focus-visible:outline-none" style={{ backgroundImage: 'linear-gradient(transparent calc(2.1rem - 1px), #101b2426 1px)', backgroundSize: '100% 2.1rem', backgroundAttachment: 'local' }} placeholder={KINDS.find((k) => k[0] === kind)![2]} />
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button className="btn" disabled={preview || progress !== null}>{progress === null ? 'Seal and send' : file && progress < 1 ? `Adding your photo, ${Math.round(progress * 100)}%` : 'Sending…'}</button>
          <label className="link flex min-h-11 cursor-pointer items-center text-sm font-semibold has-[:focus-visible]:outline-2">
            <input type="file" accept={ACCEPT_IMAGES} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />{file ? `Photo: ${file.name.slice(0, 24)}` : 'Add a photograph'}
          </label>
        </div>
        <p role="status" className={`mt-4 empty:hidden ${result?.ok ? 'font-semibold' : 'error'}`}>{result?.text ?? ''}</p>
      </form>
      {letters.length > 0 && (
        <details className="mt-6"><summary className="min-h-11 cursor-pointer py-2 font-semibold">Letters you’ve sent ({letters.length})</summary>
          <ul>{letters.map((l) => <li key={l.id} className="border-t border-rule py-4"><p className="whitespace-pre-wrap font-display text-lg italic [overflow-wrap:anywhere]">{l.body}</p>{l.photo && <img src={`/api/media/${l.photo}`} alt="The photograph you sent with this letter" loading="lazy" className="mt-3 h-32" />}</li>)}</ul>
        </details>
      )}
    </div>
  )
}

export function Gallery({ items, open, after, preview, arrival }: { items: GalleryItem[]; open: boolean; after: boolean; preview: boolean; arrival: string }) {
  const router = useRouter()
  const [status, setStatus] = useState<string | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [view, setView] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const busy = status?.endsWith('…') ?? false

  async function add(files: FileList | null) {
    if (!files?.length || preview) return
    const list = [...files]
    const failed: string[] = []
    let done = 0
    setErrors([])
    for (const [i, f] of list.entries()) {
      const name = list.length > 1 ? `${i + 1} of ${list.length}` : ''
      const r = await uploadMedia(f, 'gallery', '', (p) => setStatus(`Uploading ${name} ${Math.round(p * 100)}%…`))
      if ('error' in r) failed.push(r.error)
      else done++
    }
    setStatus(done ? `${done === 1 ? 'Got it.' : `Got all ${done}.`} You’ll see ${done === 1 ? 'it' : 'them'} here; everyone else will once the host says yes.` : null)
    setErrors([...new Set(failed)])
    startTransition(() => router.refresh())
  }
  const show = (i: number) => { setView(i); dialog.current?.showModal() }
  const step = (d: number) => setView((v) => (v === null ? v : (v + d + items.length) % items.length))
  const current = view === null ? null : items[view]

  return (
    <div>
      {open ? (
        <div className="flex flex-wrap items-center gap-5">
          <label className={`btn cursor-pointer has-[:focus-visible]:outline-2 ${busy || preview ? 'pointer-events-none opacity-60' : ''}`}>
            <input type="file" accept={ACCEPT_MEDIA} multiple className="sr-only" disabled={busy || preview} onChange={(e) => { void add(e.target.files); e.target.value = '' }} />Add photos and videos
          </label>
          <p role="status" className="nums max-w-md text-muted">{status ?? 'JPEG, PNG, WebP, MP4 or MOV, up to 50 MB each.'}</p>
        </div>
      ) : !after && <p className="title italic text-accent">Opens at {arrival}, when we meet at the dock.</p>}
      {errors.map((e) => <p key={e} role="alert" className="error mt-3">{e}</p>)}

      {items.length > 0 ? (
        <ul className={`mt-10 gap-3 ${after ? 'columns-2 md:columns-3 lg:columns-4' : 'columns-2 md:columns-3'}`}>
          {items.map((m, i) => (
            <li key={m.id} className="mb-3 break-inside-avoid">
              <button className="group relative block w-full overflow-hidden bg-field" onClick={() => show(i)} aria-label={`Open ${m.video ? 'video' : 'photo'} from ${m.author}`}>
                {m.video ? <><video src={`/api/media/${m.id}#t=0.1`} muted playsInline preload="metadata" className="w-full" /><span className="absolute left-3 top-3 bg-navy/75 px-2 py-1 text-xs font-semibold text-ivory">Video</span></>
                  : <img src={`/api/media/${m.id}`} alt={m.caption ?? `Shared by ${m.author}`} loading="lazy" className="w-full transition-transform duration-700 group-hover:scale-[1.03]" />}
                {m.status === 'review' && <span className="absolute inset-x-0 bottom-0 bg-navy/80 px-3 py-2 text-left text-xs text-ivory">Waiting for the host’s okay</span>}
              </button>
            </li>
          ))}
        </ul>
      ) : after && <p className="lede mt-8">No pictures yet. If you took some, Lisa would love them.</p>}

      <dialog ref={dialog} onClose={() => setView(null)} onKeyDown={(e) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) }} className="tone-night m-0 h-dvh max-h-none w-screen max-w-none !bg-ink/95 p-0">
        {current && (
          <figure className="flex h-full flex-col">
            <div className="flex items-center justify-between px-4 py-2 text-sm"><figcaption className="text-muted">Shared by {current.author}</figcaption><button className="min-h-11 px-3 font-semibold" onClick={() => dialog.current?.close()}>Close</button></div>
            <div className="flex min-h-0 flex-1 items-center justify-center px-2">
              {current.video ? <video key={current.id} src={`/api/media/${current.id}`} controls autoPlay playsInline className="max-h-full max-w-full" /> : <img src={`/api/media/${current.id}`} alt={current.caption ?? `Shared by ${current.author}`} className="max-h-full max-w-full object-contain" />}
            </div>
            <div className="flex justify-center gap-3 p-4"><button className="btn btn-quiet" onClick={() => step(-1)}>Previous</button><button className="btn btn-quiet" onClick={() => step(1)}>Next</button></div>
          </figure>
        )}
      </dialog>
    </div>
  )
}
