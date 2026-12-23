'use client'
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="tone-ocean flex min-h-dvh flex-col items-center justify-center px-6 text-center"><h1 className="display">A little rough water.</h1><p className="lede mt-5">Something didn’t load. Your RSVP and messages are safe.</p><button className="btn mt-8" onClick={reset}>Try again</button></main>
}
