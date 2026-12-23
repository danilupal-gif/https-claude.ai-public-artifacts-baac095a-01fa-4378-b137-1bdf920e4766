import 'server-only'

export function required(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`Missing environment variable ${name}. See .env.example and README.md.`)
  return v
}

export const siteUrl = () => required('SITE_URL').replace(/\/$/, '')

const all = (...names: string[]) => names.every((n) => !!process.env[n])
export const emailReady = () => all('RESEND_API_KEY', 'EMAIL_FROM')
export const smsReady = () => all('TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM')
export const cronReady = () => all('CRON_SECRET')
