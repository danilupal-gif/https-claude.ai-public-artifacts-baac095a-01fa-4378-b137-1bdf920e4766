// pnpm create-host <email> "<name>" <honoree|organizer>
// The password is read from HOST_PASSWORD, or generated and printed once.
import { randomBytes } from 'node:crypto'
import { check, db } from './env.mjs'

const [email, name, role = 'organizer'] = process.argv.slice(2)
if (!email || !name || !['honoree', 'organizer'].includes(role)) { console.error('Usage: pnpm create-host lisa@example.com "Lisa" honoree'); process.exit(1) }
const password = process.env.HOST_PASSWORD || randomBytes(12).toString('base64url')
const { user } = check(await db.auth.admin.createUser({ email, password, email_confirm: true }), 'Creating login')
check(await db.from('hosts').insert({ user_id: user.id, display_name: name, role }), 'Granting access')
console.log(`Host ready: ${email}`)
if (!process.env.HOST_PASSWORD) console.log(`Password (shown once): ${password}`)
