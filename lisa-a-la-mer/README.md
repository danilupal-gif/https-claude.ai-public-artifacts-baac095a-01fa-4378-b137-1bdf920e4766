# Lisa à la Mer

A private, invitation-only microsite: animated invitation, RSVPs with a hard passenger limit, boarding passes, live weather, guestbook, gallery, and a host dashboard.

This repository is public, so **the address, schedule, photos and guest list are not in it.** They live in Supabase and are only served to invited guests and hosts. The `private/` folder is git-ignored; never commit it.

## Set it up (about 30 minutes)

**1. Supabase** ([supabase.com](https://supabase.com), free plan is enough)
1. Create a project.
2. Open SQL Editor, paste all of `supabase/migrations/20261223000000_init.sql`, and run it once.
3. Under Authentication → Sign In / Providers, turn **off** "Allow new users to sign up".

**2. Your computer** (Node 22+ and pnpm)
```bash
cd lisa-a-la-mer
pnpm install
cp .env.example .env.local        # fill in the Required section
pnpm seed                         # loads private/event.json, hero.jpg, yacht.jpg
pnpm create-host you@example.com "Your Name" organizer
pnpm create-host lisa@example.com "Lisa" honoree
pnpm dev                          # http://localhost:3000/host
```
No `private/` folder? Skip `pnpm seed` and enter everything in the dashboard, or copy `event.example.json` to `private/event.json`.

**3. Vercel**
1. New project → import this repository → set **Root Directory** to `lisa-a-la-mer`. Keep it separate from the existing website's project.
2. Add the variables from `.env.example`. Set `SITE_URL` to the final address, then redeploy.

**4. Go live**
1. Sign in at `/host` and work through "Still to confirm".
2. Confirm the date, then press **Publish**. It can't be published before the date is confirmed.
3. Add guests. Each gets a personal link: use Text, WhatsApp or Copy invitation beside their name.

## Optional connections

| Feature | What it needs | Without it |
|---|---|---|
| Email: RSVP receipts, host alerts, reminders | `RESEND_API_KEY`, `EMAIL_FROM` on a domain verified in [Resend](https://resend.com), `HOST_NOTIFY_EMAILS` | Activity shows in the dashboard only |
| Text reminders | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`. US numbers need Twilio's A2P 10DLC or toll-free verification, which can take days or weeks | Text and WhatsApp buttons open your own phone's apps |
| Scheduled reminders | `CRON_SECRET`, plus email or text | "Send now" still works once email or text is connected |

Weather (Open-Meteo, National Weather Service), maps and calendars need no keys.

## How it behaves

- **Capacity** is enforced in the database. Seats set aside + held RSVPs + confirmed guests can never pass the limit, even if everyone replies at once. Extra yeses join a waitlist, and an open seat goes to the waitlist before a new reply.
- **RSVPs** close at midnight Miami time at the end of the deadline day. Hosts can still make changes.
- **Changing the date** takes the invitation offline until it is confirmed again.
- **Weather** shows labeled ten-year averages until the event is 15 days away, then the live forecast. It refreshes every 3 hours, then hourly in the last week, then every 10 minutes from the day before.  If Open-Meteo is unreachable or over its shared daily limit, the final week falls back to the official National Weather Service forecast (which has no UV index). With neither, the page says so.
- **Reminders** run daily at 13:00 UTC (8 AM Miami time in winter) and send only what a host has scheduled. No one is messaged twice.
- **Uploads** are private, checked by content, and re-encoded on the guest's phone, which strips photo location data. Videos are uploaded as they are. Gallery items wait for host approval.
- **Day of:** sign in to `/host` on a phone, then scan boarding passes with the normal camera to check guests in.
- **Afterward** the page turns into an album. Lisa's letters are at `/host/keepsake`, ready to print.

## Development

```bash
pnpm typecheck
pnpm test        # database tests run only against a local Supabase, never a hosted one
```
For the database tests, run `pnpm exec supabase init && pnpm exec supabase start` and point `.env.local` at the local keys it prints. They need an empty guest list.
