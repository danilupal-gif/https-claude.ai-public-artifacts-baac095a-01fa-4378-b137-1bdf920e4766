import type { ReactNode } from 'react'
import type { InvitationData } from '@/lib/invitation'
import type { Weather } from '@/lib/weather'
import { firstName } from '@/lib/types'
import { Header, RsvpBar } from './chrome'
import { Constellation } from './constellation'
import { CopyButton } from './copy'
import { Countdown, HeroCountdown } from './countdown'
import { Forecast } from './forecast'
import { Rsvp } from './rsvp'
import { Gallery, Letters, Songs } from './social'
import { StyleEdit } from './style-edit'
import { Water } from './water'

const Section = ({ id, tone, children, className = '' }: { id?: string; tone: string; children: ReactNode; className?: string }) => (
  <section id={id} className={`section tone-${tone} ${className}`}><div className="shell relative">{children}</div></section>
)
const Horizon = ({ time, children }: { time: 'golden' | 'dusk'; children?: ReactNode }) => (
  <div className="relative h-[62svh] overflow-hidden">
    <img src={`/textures/ocean-${time}.webp`} alt="" loading="lazy" className="drift absolute inset-0 h-full w-full object-cover" />
    <div className={`absolute inset-0 ${time === 'golden' ? 'bg-gradient-to-t from-navy/70 via-navy/5 to-transparent' : 'bg-gradient-to-t from-navy to-transparent'}`} />
    {children && <div className="shell absolute inset-x-0 bottom-12 text-ivory md:bottom-16">{children}</div>}
  </div>
)

export function Invitation({ d, weather, preview = false }: { d: InvitationData; weather: Weather; preview?: boolean }) {
  const after = d.phase === 'after'
  const first = d.guest ? firstName(d.guest.name) : null
  const rsvpLabel = d.guest?.status === 'confirmed' ? 'Your boarding pass' : 'RSVP'
  const rsvpHref = d.guest?.status === 'confirmed' ? '#pass' : '#rsvp'

  const gallery = (
    <Section id="gallery" tone="dusk">
      <h2 className="display">{after ? 'The Album' : 'Paparazzi at Sea'}</h2>
      <p className="lede mb-10 mt-6">{after ? 'The light, the laughs, the looks. Everything we caught, all in one place.' : 'Everyone’s a photographer today. Share your best shots and we’ll turn them into an album for Lisa. Only invited guests can see them.'}</p>
      <Gallery items={d.gallery} open={d.galleryOpen} after={after} preview={preview} arrival={d.arrival} />
      <p className="mt-12 flex flex-wrap gap-x-6 gap-y-2 font-display text-xl italic text-accent"><span>#LisaALaMer</span><span>#CapricornAtSea</span><span>#TheLisaExperience</span><span>#LisaSetsSail</span></p>
    </Section>
  )

  return (
    <>
      <Header from={d.arrival.replace(' PM', '').replace(' AM', '')} to={d.return.replace(' PM', '').replace(' AM', '')} music={d.photos.music} />
      <main>
        {/* ── Hero ── */}
        <section id="top" className="tone-ocean relative overflow-hidden lg:grid lg:min-h-svh lg:grid-cols-[1fr_minmax(0,46vw)]">
          <div className="relative h-svh min-h-[40rem] lg:order-2 lg:h-auto">
            <picture>
              {d.photos.hero
                ? <img src={`${d.photos.hero}&w=1200`} srcSet={[828, 1200, 1600].map((w) => `${d.photos.hero}&w=${w} ${w}w`).join(', ')} sizes="(min-width: 1024px) 46vw, 80vh" alt="Lisa reclining on the net of a yacht in seafoam linen and a silk headscarf, holding a glass, deep blue sea behind her" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover object-[74%_50%] lg:object-[60%_30%]" />
                : <img src="/textures/ocean-noon.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />}
            </picture>
            <div className="absolute inset-0 bg-[linear-gradient(180deg,#073f5899_0%,#073f5822_24%,transparent_40%,transparent_48%,#101b24b3_66%,#101b24f2_90%,#101b24_100%)] lg:bg-[linear-gradient(90deg,#073f58_0%,transparent_14%)]" />
          </div>
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pb-9 pt-[4.5rem] lg:pointer-events-auto lg:relative lg:order-1 lg:justify-center lg:gap-10 lg:py-24 lg:pl-[max(4rem,calc((100vw-1240px)/2+4rem))] lg:pr-10">
            <Water className="hidden opacity-20 lg:block" />
            <h1 className="relative z-10 px-5 text-center font-display leading-[0.82] lg:px-0 lg:text-left">
              <span className="block text-[min(32vw,15svh)] tracking-[0.02em] lg:text-[17.5vw] lg:tracking-[-0.01em]">LISA</span>
              <span className="sr-only italic lg:not-sr-only lg:mt-[0.3em] lg:block lg:text-[6.4vw]">à la Mer</span>
            </h1>
            <div className="pointer-events-auto relative z-10 px-5 text-center lg:px-0 lg:text-left">
              <p aria-hidden className="font-display text-[min(17vw,9svh)] italic leading-none lg:hidden">à la Mer</p>
              <p className="mt-3 font-display text-xl lg:mt-0 lg:text-3xl lg:italic">A Capricorn Affair at Sea</p>
              <p className="mt-2 text-[1.0625rem] font-semibold">{d.date}<span className="hidden sm:inline">, </span><br className="sm:hidden" />Miami, Florida</p>
              <p className="mt-1 text-ivory/85"><HeroCountdown arrival={d.arrivalIso} /></p>
              {!after && <a href={rsvpHref} className="btn mt-5 min-w-52 !border-gold !bg-gold !text-navy hover:!border-ivory hover:!bg-ivory">{rsvpLabel}</a>}
            </div>
          </div>
        </section>

        {d.announcement && <aside aria-label="Announcement" className="bg-gold py-4 text-navy"><p className="shell text-center font-semibold">{d.announcement}</p></aside>}

        <Section tone="day">
          <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-20">
            <p className="font-display text-[clamp(2.1rem,5.2vw,4.25rem)] leading-[1.08] tracking-[-0.01em] text-balance">The ocean is calling, the champagne is chilling, and Capricorn season isn’t over just yet.</p>
            <div className="lg:pt-3">
              {first && <p className="title mb-4 italic">{first},</p>}
              <p className="lede">Join me for an intimate birthday celebration on the waters of Miami. Five hours of sunshine, beautiful views, good music, great company, and unforgettable memories as we celebrate another year of life in true Capricorn style.</p>
              <p className="mt-6 font-sign text-7xl leading-none text-ocean">Lisa</p>
            </div>
          </div>
        </Section>

        {after && gallery}

        {/* ── Countdown ── */}
        {!after && (
          <section className="section tone-ocean overflow-hidden">
            <Water className="opacity-30" />
            <div className="shell relative"><Countdown arrival={d.arrivalIso} departure={d.departureIso} returns={d.returnIso} arrivalLabel={d.arrival} departureLabel={d.departure} date={d.dateNoYear} /></div>
          </section>
        )}

        {/* ── Voyage ── */}
        <Section id="voyage" tone="day">
          <h2 className="sr-only">The Voyage</h2>
          <div className="rise">
            <p className="title italic text-accent">Be at the dock by</p>
            <p className="mt-5 flex flex-wrap items-end gap-x-7 gap-y-4 font-display leading-[0.82]">
              <span className="text-[clamp(7rem,35vw,10rem)] tracking-[-0.045em] lg:text-[min(27vw,21.5rem)]">{d.arrival.split(' ')[0]}</span>
              <span className="pb-[0.12em] text-[clamp(2.75rem,7vw,5.5rem)]">{d.arrival.split(' ')[1]} <em className="text-accent">sharp</em></span>
            </p>
          </div>
          <div className="mt-16 grid gap-14 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
            <div className="border-t-2 border-fg pt-6">
              <h3 className="font-display text-[clamp(2.1rem,5vw,3.4rem)] leading-[1.02]">THE YACHT WAITS FOR NO ONE.</h3>
              <p className="lede mt-5">Please arrive at the dock by <strong className="text-fg">{d.arrival} SHARP</strong>. We set sail promptly at {d.departure}, and the yacht will not wait for late arrivals. If you’re not there on time, you’ll be waving from the dock!</p>
            </div>
            <ol className="nums">
              {[
                { time: d.arrival, title: 'Meet at the Dock', note: undefined as string | undefined },
                { time: d.departure, title: 'All Aboard & Departure' },
                { time: `${d.departure}–${d.return}`, title: 'The Birthday Voyage' },
                ...d.itinerary,
                { time: d.return, title: 'Return to the Marina' },
              ].map((s, i) => (
                <li key={i} className="grid grid-cols-[1fr] gap-1 border-t border-rule py-5 sm:grid-cols-[11rem_1fr]">
                  <span className="font-semibold text-accent">{s.time}</span>
                  <span className="title">{s.title}{s.note && <span className="mt-1 block font-sans text-base text-muted">{s.note}</span>}</span>
                </li>
              ))}
            </ol>
          </div>
        </Section>

        {/* ── Table & toast ── */}
        {(d.dining || d.drinks) && (
          <Section id="table" tone="sand">
            <h2 className="display">The Table &amp; the Toast</h2>
            <div className="mt-12 grid gap-12 md:grid-cols-2 md:gap-20">
              {d.drinks && <div className="rise border-t-2 border-fg pt-6"><h3 className="title !text-[clamp(1.9rem,4vw,2.75rem)] italic">Bring your bottle</h3><p className="lede mt-4">{d.drinks}</p></div>}
              {d.dining && <div className="rise border-t-2 border-fg pt-6"><h3 className="title !text-[clamp(1.9rem,4vw,2.75rem)] italic">Then, a table for all of us</h3><p className="lede mt-4">{d.dining}</p></div>}
            </div>
          </Section>
        )}

        {/* ── Dock ── */}
        <Section id="dock" tone="sea">
          <div className="split grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
            <div>
              <h2 className="display">Meet Us at the Dock</h2>
              <address className="title mt-8 not-italic">{d.address1}<br />{d.address2}</address>
              <p className="lede mt-5">Allow extra time for traffic on the causeway, parking, and finding the dock itself.</p>
              <dl className="mt-6 space-y-4">
                {d.slip && <div><dt className="font-semibold">Where to find us</dt><dd className="whitespace-pre-line text-muted">{d.slip}</dd></div>}
                {d.parking && <div><dt className="font-semibold">Parking</dt><dd className="whitespace-pre-line text-muted">{d.parking}</dd></div>}
              </dl>
              <div className="mt-8 flex flex-wrap gap-3">
                <a className="btn" href={d.directions} target="_blank" rel="noreferrer">Get Directions</a>
                <a className="btn btn-quiet" href={d.appleMaps} target="_blank" rel="noreferrer">Apple Maps</a>
                <a className="btn btn-quiet" href={d.googleMaps} target="_blank" rel="noreferrer">Google Maps</a>
                <CopyButton text={d.addressLine} label="Copy Address" copied="Address copied" />
              </div>
              <div className="mt-8 border-t border-rule pt-6">
                <p className="font-semibold">Add to Calendar</p>
                <p className="mt-1 text-muted">Saved for {d.arrival}, when you need to be there.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <a className="btn btn-quiet" href="/api/calendar">Apple or Outlook</a>
                  <a className="btn btn-quiet" href={d.googleCalendar} target="_blank" rel="noreferrer">Google Calendar</a>
                </div>
              </div>
            </div>
            <iframe title={`Map of ${d.addressLine}`} src={d.mapEmbed} loading="lazy" referrerPolicy="no-referrer" allowFullScreen className="h-[26rem] w-full border-0 bg-field lg:h-full lg:min-h-[36rem]" />
          </div>
        </Section>

        {/* ── Yacht ── */}
        <section id="yacht" className="section tone-ocean overflow-hidden">
          <div className="shell">
            <h2 className="display">Your Yacht for the Day</h2>
            <div className="mt-12 grid items-end gap-10 lg:grid-cols-[1.45fr_1fr] lg:gap-14">
              {d.photos.yacht
                ? <figure><img src={`${d.photos.yacht}&w=1200`} alt={`The ${d.yacht ?? 'yacht'} reserved for the day, under way in blue water`} loading="lazy" className="aspect-[3/2] w-full max-w-[42rem] object-cover" /><figcaption className="mt-3 text-sm text-muted">The actual yacht we’ve reserved</figcaption></figure>
                : <div className="relative aspect-[3/2] overflow-hidden"><Water className="opacity-40" /></div>}
              <div>
                {d.yacht && <p className="font-display text-[clamp(2.5rem,5.5vw,4.25rem)] leading-[0.98]">{d.yacht}</p>}
                <ul className="mt-7">
                  {[...d.features, d.captain && `${d.captain} at the helm`].filter(Boolean).map((f) => <li key={String(f)} className="title border-t border-rule py-4 !text-xl">{f}</li>)}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {!after && <Section id="forecast" tone="day"><Forecast initial={weather} date={d.dateNoYear} window={`${d.arrival} to ${d.return}`} note={d.weatherNote} /></Section>}

        {!after && <Section id="style" tone="sand"><StyleEdit dressCode={d.dressCode} photos={d.photos.style} /></Section>}

        <Horizon time="golden"><p className="max-w-3xl font-display text-[clamp(2rem,5vw,3.75rem)] italic leading-[1.05]">Born on Christmas. Celebrated in Paradise.</p></Horizon>

        {/* ── RSVP ── */}
        {!after && (
          <Section id="rsvp" tone="day">
            <div className="split grid gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
              <div>
                <h2 className="display">Your presence is requested.</h2>
                <p className="title mt-6 italic text-accent">Kindly RSVP by {d.deadline}.</p>
                <Constellation className="mt-10 hidden w-4/5 text-accent lg:block" title="The constellation Capricornus" />
              </div>
              <Rsvp guest={d.guest} deadline={d.deadline} open={d.rsvpOpen} full={d.boatFull} contact={d.contact} preview={preview} />
            </div>
          </Section>
        )}

        {/* ── Boarding pass ── */}
        {d.guest?.status === 'confirmed' && (
          <section id="pass" className="section tone-ocean overflow-hidden">
            <Water className="opacity-25" />
            <div className="split shell relative grid items-center gap-12 lg:grid-cols-2">
              <div>
                <h2 className="display">Your VIP Boarding Pass</h2>
                <p className="lede mt-6">Don’t miss the boat. Save this to your phone and have it ready at the dock.</p>
                <dl className="mt-8"><dt className="text-sm text-muted">Confirmation</dt><dd className="mt-1 text-2xl font-semibold tracking-[0.08em]">{d.guest.confirmation}</dd></dl>
                <div className="mt-8 flex flex-wrap gap-3">
                  <a className="btn" href="/api/pass/png?save" download>Save as image</a>
                  <a className="btn btn-quiet" href="/api/pass/pdf?save" download>Save as PDF</a>
                </div>
              </div>
              <img src="/api/pass/png" width={1080} height={1920} loading="lazy" alt={`Boarding pass for ${d.guest.name}. ${d.date}. Arrive ${d.arrival} sharp, depart ${d.departure}, return ${d.return}. Confirmation ${d.guest.confirmation}.`} className="rise mx-auto h-auto w-full max-w-[23rem] shadow-[0_40px_90px_-20px_#0009]" />
            </div>
          </section>
        )}

        {/* ── Gifts ── */}
        <Section id="gifts" tone="sand">
          <div className="split grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
            <div>
              <h2 className="display">Spoil the Birthday Girl</h2>
              <p className="lede mt-6">Your presence is the greatest gift, but if you’re feeling a little extra generous, here’s how you can shower the birthday girl with love.</p>
            </div>
            <div className="border-t border-rule">
              {d.gifts.zelle && (
                <div className="border-b border-rule py-7">
                  <h3 className="title">Send via Zelle</h3>
                  <p className="mt-2 text-muted">Open your bank’s app, choose Zelle, and send to{d.gifts.zelle.name && <> <strong className="text-fg">{d.gifts.zelle.name}</strong> at</>}:</p>
                  <p className="mt-2 text-lg font-semibold [overflow-wrap:anywhere]">{d.gifts.zelle.id}</p>
                  {d.gifts.zelle.qr && <img src={`${d.gifts.zelle.qr}&w=480`} alt="Zelle QR code. Scan it inside your banking app." loading="lazy" className="mt-4 w-44 bg-white p-2" />}
                  <div className="mt-4"><CopyButton text={d.gifts.zelle.id} label="Copy Zelle details" /></div>
                </div>
              )}
              {d.gifts.cashApp && (
                <div className="flex flex-wrap items-center justify-between gap-6 border-b border-rule py-7">
                  <div><h3 className="title">Send via Cash App</h3><p className="mt-1 text-lg font-semibold">{d.gifts.cashApp.tag}</p><a className="btn mt-4" href={d.gifts.cashApp.url} target="_blank" rel="noreferrer">Open Cash App</a></div>
                  <img src={d.gifts.cashApp.qr} alt={`QR code for ${d.gifts.cashApp.tag} on Cash App`} className="w-32" />
                </div>
              )}
              {([[d.gifts.registry, 'Shop Lisa’s Gift Registry'], [d.gifts.wishlist, 'Shop Lisa’s Birthday Wishlist']] as const).map(([href, label]) => href && <a key={label} href={href} target="_blank" rel="noreferrer" className="title flex min-h-20 items-center justify-between gap-4 border-b border-rule py-5 hover:text-accent">{label}<span aria-hidden className="font-sans text-xl">↗</span></a>)}
              <a href="#letters" className="title flex min-h-20 items-center justify-between gap-4 border-b border-rule py-5 hover:text-accent">Leave a Birthday Message<span aria-hidden className="font-sans text-xl">↓</span></a>
            </div>
          </div>
        </Section>

        {/* ── Music ── */}
        <Section id="music" tone="ocean">
          <div className="split grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
            <div>
              <h2 className="display"><span className="block">Good Music.</span> <span className="block">Good Energy.</span> <span className="block">Good Company.</span></h2>
              {d.playlist && <a className="btn mt-9" href={d.playlist} target="_blank" rel="noreferrer">Listen to the playlist</a>}
            </div>
            <div><p className="lede mb-8">This is the sound of Lisa, and you’re helping write it. What has to play when we hit open water?</p><Songs songs={d.songs} preview={preview} /></div>
          </div>
        </Section>

        <Horizon time="dusk" />

        {/* ── Letters ── */}
        <Section id="letters" tone="dusk" className="!pt-10">
          <div className="split grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
            <div>
              <h2 className="display">Love Letters to Lisa</h2>
              <p className="lede mt-6">Leave her something to open long after the sun goes down. Your letter is private: only Lisa and the host can read it.</p>
              <p className="mt-8 font-sign text-7xl text-accent" aria-hidden>with love</p>
            </div>
            <Letters letters={d.letters} preview={preview} />
          </div>
        </Section>

        {!after && gallery}

        {/* ── FAQ ── */}
        <Section id="faq" tone="dusk">
          <div className="split grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
            <h2 className="display">Before You Board</h2>
            <div className="border-t border-rule">
              {d.faqs.map((f) => (
                <details key={f.key} className="group border-b border-rule" open={f.key === 'late'}>
                  <summary className="title flex cursor-pointer list-none items-center justify-between gap-6 py-6 [&::-webkit-details-marker]:hidden">{f.q}<span aria-hidden className="font-sans text-2xl text-accent transition-transform duration-300 group-open:rotate-45">+</span></summary>
                  <p className="lede whitespace-pre-line pb-7">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Section>
      </main>

      <footer className="tone-dusk relative overflow-hidden pb-32 pt-10 text-center md:pb-20">
        <div className="shell">
          <Constellation className="mx-auto w-full max-w-lg text-accent" title="The constellation Capricornus" />
          <p className="mt-4 font-display text-2xl italic">Lisa à la Mer</p>
          <p className="mt-2 text-sm text-muted">A Capricorn, born on the twenty-fifth of December.</p>
          <p className="mt-6 text-sm text-muted">This invitation is personal to you. Please don’t share your link.</p>
        </div>
      </footer>
      {!after && !preview && d.guest?.status === 'pending' && d.rsvpOpen && <RsvpBar label={`RSVP by ${d.deadline.split(',')[0]}`} />}
    </>
  )
}
