import { redirect } from 'next/navigation'
import { getHost } from '@/lib/session'
import { LoginForm } from './form'

export default async function Login({ searchParams }: PageProps<'/host/login'>) {
  const next = String((await searchParams).next ?? '/host')
  if (await getHost()) redirect('/host')
  return (
    <main className="tone-ocean flex min-h-dvh items-center justify-center p-5">
      <div className="tone-day paper w-full max-w-md p-8 shadow-2xl sm:p-12">
        <h1 className="font-display text-4xl">The host’s cabin</h1>
        <p className="mt-2 text-muted">For Lisa and her organizer.</p>
        <LoginForm next={next} />
      </div>
    </main>
  )
}
