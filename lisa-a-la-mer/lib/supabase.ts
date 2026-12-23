import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { required } from './env'

/** Bypasses row-level security. Only call after verifying the guest or host session. */
export function admin() {
  return createClient(required('NEXT_PUBLIC_SUPABASE_URL'), required('SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
    // Next caches fetch() inside route handlers; guest data must always be live.
    global: { fetch: (url, init) => fetch(url, { ...init, cache: 'no-store' }) },
  })
}

/** Acts as the signed-in host. Row-level security applies to every query. */
export async function hostClient() {
  const jar = await cookies()
  return createServerClient(required('NEXT_PUBLIC_SUPABASE_URL'), required('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) jar.set(name, value, { ...options, httpOnly: true, secure: process.env.NODE_ENV === 'production' && !process.env.SITE_URL?.startsWith('http://') })
        } catch {
          // Server Components can't set cookies; proxy.ts refreshes them instead.
        }
      },
    },
  })
}
