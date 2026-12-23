import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Keeps the host's login fresh and turns away anyone without one before a
// dashboard page renders. Pages and actions still check host membership themselves.
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return res
  const db = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) req.cookies.set(name, value)
        res = NextResponse.next({ request: req })
        for (const { name, value, options } of list) res.cookies.set(name, value, { ...options, httpOnly: true, secure: req.nextUrl.protocol === 'https:' })
      },
    },
  })
  const { data } = await db.auth.getUser()
  if (!data.user && !req.nextUrl.pathname.startsWith('/host/login')) {
    const to = new URL('/host/login', req.url)
    to.searchParams.set('next', req.nextUrl.pathname)
    return NextResponse.redirect(to)
  }
  return res
}

export const config = { matcher: ['/host/:path*', '/preview'] }
