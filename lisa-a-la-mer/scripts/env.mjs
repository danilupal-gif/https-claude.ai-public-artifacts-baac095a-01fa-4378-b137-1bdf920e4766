import { existsSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env
if (!url || !key) { console.error('Fill in .env.local first (copy .env.example).'); process.exit(1) }
export const db = createClient(url, key, { auth: { persistSession: false } })
export const check = ({ data, error }, what) => { if (error) { console.error(`${what}: ${error.message}`); process.exit(1) } return data }
