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
import { DaySlider } from './day-slider'
import { RippleImage } from './ripple'
import { Tilt } from './tilt'
import { Water } from './water'

const Section = ({ id, tone, children, className = '' }: { id?: string; tone: string; children: ReactNode; className?: string }) => (
  <section id={id} className={`section tone-${tone} ${className}`}><div className="shell relative">{children}</div></section>
)
/** Biscayne Bay, imagined: an original rendering, not a photograph of a real place or view. */
const Scene = ({ time, children }: { time: 'dusk' | 'night'; children: ReactNode }) => (
  <div className="relative h-[88svh] min-h-[34rem] overflow-hidden bg-ink text-ivory">
    <RippleImage src={`/textures/miami-${time}.webp`} className="object-[28%_50%] lg:object-[50%_30%]" />
    <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#0a0e15_0%,#0a0e1500_24%,#0a0e1500_42%,#0a0e15a6_72%,#0a0e15_100%)]" />
    <div className="shell absolute inset-x-0 bottom-14 md:bottom-20">{children}</div>
  </div>
)
const CLOSE_UP = { width: '260%', left: '-27%', top: '-86%' }
const Palm = ({ className = '' }: { className?: string }) => <div aria-hidden className={`palm right-0 top-0 aspect-square w-[min(120vw,64rem)] ${className}`} />

export function Invitation({ d, weather, preview = false }: { d: InvitationData; weather: Weather; preview?: boolean }) {
  const after = d.phase === 'after'
  const first = d.guest ? firstName(d.guest.name) : null
  const rsvpLabel = d.guest?.status === 'confirmed' ? 'Your boarding pass' : 'RSVP'
  const rsvpHref = d.guest?.status === 'confirmed' ? '#pass' : '#rsvp'

  const gallery = (
    <Section id="gallery" tone="night">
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
        <section id="top" className="tone-night relative overflow-hidden lg:grid lg:min-h-svh lg:grid-cols-[1fr_minmax(0,46vw)]">
          <div className="relative h-svh min-h-[40rem] lg:order-2 lg:h-auto">
            <picture>
              {d.photos.hero
                ? <img src={`${d.photos.hero}&w=1200`} srcSet={[828, 1200, 1600].map((w) => `${d.photos.hero}&w=${w} ${w}w`).join(', ')} sizes="(min-width: 1024px) 46vw, 80vh" alt="Lisa reclining on the net of a yacht in seafoam linen and a silk headscarf, holding a glass, deep blue sea behind her" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover object-[74%_50%] lg:object-[60%_30%]" />
                : <img src="/textures/miami-dusk.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />}
            </picture>
            <div className="absolute inset-0 bg-[linear-gradient(180deg,#0a0e15a6_0%,#0a0e1526_24%,transparent_38%,transparent_50%,#0a0e15b8_68%,#0a0e15f5_90%,#0a0e15_100%)] lg:bg-[linear-gradient(90deg,#0a0e15_0%,transparent_22%),linear-gradient(0deg,#0a0e15_0%,transparent_20%)]" />
          </div>
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pb-9 pt-[4.5rem] lg:pointer-events-auto lg:relative lg:order-1 lg:justify-center lg:gap-10 lg:py-24 lg:pl-[max(4rem,calc((100vw-1240px)/2+4rem))] lg:pr-10">
            <Water className="hidden opacity-20 lg:block" color={[1, 0.44, 0.33]} />
            <h1 className="relative z-10 px-5 text-center font-display leading-[0.82] lg:px-0 lg:text-left">
              <span className="block text-[min(32vw,15svh)] tracking-[0.02em] lg:text-[17.5vw] lg:tracking-[-0.01em]">LISA</span>
              <span className="sr-only italic lg:not-sr-only lg:mt-[0.3em] lg:block lg:text-[6.4vw]">à la Mer</span>
            </h1>
            <div className="pointer-events-auto relative z-10 px-5 text-center lg:px-0 lg:text-left">
              <p aria-hidden className="font-display text-[min(17vw,9svh)] italic leading-none lg:hidden">à la Mer</p>
              <p className="mt-3 font-display text-xl lg:mt-0 lg:text-3xl lg:italic">A Capricorn Affair at Sea</p>
              <p className="mt-2 text-[1.0625rem] font-semibold">{d.date}<span className="hidden sm:inline">, </span><br className="sm:hidden" />Miami, Florida</p>
              <p className="mt-1 text-ivory/85"><HeroCountdown arrival={d.arrivalIso} /></p>
              {!after && <a href={rsvpHref} className="btn btn-heat mt-5 min-w-52">{rsvpLabel}</a>}
            </div>
          </div>
        </section>

        {d.announcement && <aside aria-label="Announcement" className="bg-heat py-4 text-[#1b080d]"><p className="shell text-center font-semibold">{d.announcement}</p></aside>}

        <section className="section tone-night overflow-hidden">
          <div className="shell relative grid gap-14 lg:grid-cols-[1.35fr_1fr] lg:gap-24">
            <div>
              <p className="font-display text-[clamp(2.5rem,6.4vw,5.5rem)] leading-[1.02] tracking-[-0.02em] text-balance">The ocean is calling, your champagne is chilling, and <em className="text-accent">Capricorn season</em> isn’t over just yet.</p>
              <div className="mt-12 lg:ml-[18%]">
                {first && <p className="title mb-4 italic">{first},</p>}
                <p className="lede">Join me for an intimate birthday celebration on the waters of Miami. Five hours of sunshine, beautiful views, good music, great company, and unforgettable memories as we celebrate another year of life in true Capricorn style.</p>
                <p className="mt-7 font-sign text-8xl leading-none text-accent">Lisa</p>
              </div>
            </div>
            {d.photos.hero && (
              <figure className="relative ml-auto aspect-[4/5] w-[78%] self-end overflow-hidden lg:w-full">
                {/* a closer crop of the same photograph, untouched */}
                <img src={`${d.photos.hero}&w=1600`} alt="Close on Lisa’s hand raising a dark goblet above the water" loading="lazy" className="absolute max-w-none" style={CLOSE_UP} />
              </figure>
            )}
          </div>
        </section>

        <Scene time="dusk">
          <p className="whitespace-nowrap font-display text-[clamp(1.9rem,9.6vw,5rem)] leading-[1.02] tracking-[-0.025em] lg:text-[min(7.4vw,7.25rem)] lg:leading-[0.96]">
            <span className="block">Salt on your skin.</span>
            <span className="block italic lg:pl-[9%]">Gold on your wrist.</span>
            <span className="block">Nowhere else to be.</span>
          </p>
          <p className="mt-6 text-ivory/80">Touch the water.</p>
        </Scene>

        {after && gallery}

        {/* ── Countdown ── */}
        {!after && (
          <section className="section tone-lagoon overflow-hidden">
            <Water className="opacity-35" color={[1, 0.5, 0.38]} />
            <div className="shell relative"><Countdown arrival={d.arrivalIso} departure={d.departureIso} returns={d.returnIso} arrivalLabel={d.arrival} departureLabel={d.departure} date={d.dateNoYear} /></div>
          </section>
        )}

        {/* ── Voyage ── */}
        <section id="voyage" className="section tone-heat overflow-hidden">
          <Palm className="opacity-[.28]" />
          <div className="shell relative">
          <h2 className="sr-only">The Voyage</h2>
          <div>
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
                { time: `${d.departure}–${d.return}`, title: 'The Birthday Voyage', note: d.drinks ? 'BYOB. Bring the bottle you love.' : undefined },
                ...(d.dining ? [{ time: 'Along the way', title: 'A Table Ashore', note: 'We dock at a restaurant and dine together, each guest covering their own meal.' }] : []),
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
        </div>
        </section>

        {!after && <DaySlider arrival={d.arrival} departure={d.departure} returns={d.return} sunset={weather.sunset} byob={!!d.drinks} dining={!!d.dining} />}

        {/* ── Table & toast ── */}
        {(d.dining || d.drinks) && (
          <Section id="table" tone="wine">
            <h2 className="display">The Table &amp; the Toast</h2>
            <div className="mt-12 grid gap-12 md:grid-cols-2 md:gap-20">
              {d.drinks && <div className="rise border-t-2 border-fg pt-6"><h3 className="title !text-[clamp(1.9rem,4vw,2.75rem)] italic">Bring your bottle</h3><p className="lede mt-4">{d.drinks}</p></div>}
              {d.dining && <div className="rise border-t-2 border-fg pt-6"><h3 className="title !text-[clamp(1.9rem,4vw,2.75rem)] italic">Then, a table for all of us</h3><p className="lede mt-4">{d.dining}</p></div>}
            </div>
          </Section>
        )}

        {/* ── Dock ── */}
        <Section id="dock" tone="night">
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
            <iframe title={`Map of ${d.addressLine}`} src={d.mapEmbed} loading="lazy" referrerPolicy="no-referrer" allowFullScreen className="h-[26rem] w-full border-0 bg-[#ece7e2] [filter:invert(.91)_hue-rotate(180deg)_saturate(.65)] lg:h-full lg:min-h-[36rem]" />
          </div>
        </Section>

        {/* ── Yacht ── */}
        <section id="yacht" className="section tone-lagoon overflow-hidden">
          <div className="shell">
            <h2 className="display">Your Yacht for the Day</h2>
            <div className="mt-12 grid items-end gap-10 lg:grid-cols-[1.45fr_1fr] lg:gap-14">
              {d.photos.yacht
                ? <figure><img src={`${d.photos.yacht}&w=1200`} alt={`The ${d.yacht ?? 'yacht'} reserved for the day, under way in blue water`} loading="lazy" className="aspect-[3/2] w-full max-w-[42rem] object-cover" /><figcaption className="mt-3 text-sm text-muted">The actual yacht we’ve reserved</figcaption></figure>
                : <div className="relative aspect-[3/2] overflow-hidden"><Water className="opacity-40" color={[1, 0.5, 0.38]} /></div>}
              <div>
                {d.yacht && <p className="font-display text-[clamp(2.5rem,5.5vw,4.25rem)] leading-[0.98]">{d.yacht}</p>}
                <ul className="mt-7">
                  {[...d.features, d.captain && `${d.captain} at the helm`].filter(Boolean).map((f) => <li key={String(f)} className="title border-t border-rule py-4 !text-xl">{f}</li>)}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {!after && <Section id="forecast" tone="night"><Forecast initial={weather} date={d.dateNoYear} window={`${d.arrival} to ${d.return}`} note={d.weatherNote} /></Section>}

        {!after && <section id="style" className="section tone-wine overflow-hidden"><Palm className="opacity-40" /><div className="shell relative"><StyleEdit dressCode={d.dressCode} photos={d.photos.style} /></div></section>}

        <Scene time="night"><p className="max-w-4xl font-display text-[clamp(2.75rem,8vw,6.5rem)] italic leading-[0.98] tracking-[-0.02em]">Born on Christmas. Celebrated in Paradise.</p></Scene>

        {/* ── RSVP ── */}
        {!after && (
          <Section id="rsvp" tone="night">
            <div className="split grid gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
              <div>
                <h2 className="display">Your presence is requested.</h2>
                <p className="title mt-6 italic text-accent">Kindly RSVP by {d.deadline}.</p>
                {(d.drinks || d.dining) && <p className="lede mt-6">{[d.drinks && 'The yacht is BYOB, so bring something you love to sip.', d.dining && 'We’ll also stop at a restaurant, where each guest orders and settles their own meal.'].filter(Boolean).join(' ')}</p>}
                <Constellation className="mt-10 hidden w-4/5 text-accent lg:block" title="The constellation Capricornus" />
              </div>
              <div className="tone-day paper self-start p-6 shadow-[0_40px_120px_-30px_#ff6f5566] sm:p-10"><Rsvp guest={d.guest} deadline={d.deadline} open={d.rsvpOpen} full={d.boatFull} contact={d.contact} preview={preview} /></div>
            </div>
          </Section>
        )}

        {/* ── Boarding pass ── */}
        {d.guest?.status === 'confirmed' && (
          <section id="pass" className="section tone-lagoon overflow-hidden">
            <Water className="opacity-30" color={[1, 0.5, 0.38]} />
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
              <Tilt className="rise mx-auto w-full max-w-[23rem]"><img src="/api/pass/png" width={1080} height={1920} loading="lazy" alt={`Boarding pass for ${d.guest.name}. ${d.date}. Arrive ${d.arrival} sharp, depart ${d.departure}, return ${d.return}. Confirmation ${d.guest.confirmation}.`} className="h-auto w-full shadow-[0_40px_90px_-20px_#0009]" /></Tilt>
            </div>
          </section>
        )}

        {/* ── Gifts ── */}
        <Section id="gifts" tone="wine">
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
        <Section id="music" tone="lagoon">
          <div className="split grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
            <div>
              <p className="mb-4 text-sm tracking-[0.14em] text-accent">GOOD MUSIC. GOOD ENERGY.</p>
              <h2 className="display"><span className="block">The Lisa</span> <span className="block italic">Edit.</span></h2>
              <p className="lede mt-6">A birthday soundtrack inspired by R&amp;B, Afrobeats, Amapiano, dancehall and soulful house. Add a song request when you RSVP and help set the vibe.</p>
              {d.playlist && <a className="btn mt-9" href={d.playlist} target="_blank" rel="noreferrer">Listen to the playlist</a>}
            </div>
            <Songs songs={d.songs} preview={preview} />
          </div>
        </Section>

        {/* ── Letters ── */}
        <Section id="letters" tone="night">
          <div className="split grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
            <div>
              <p className="mb-4 text-sm tracking-[0.14em] text-accent">LOVE LETTERS &amp; MEMORIES</p>
              <h2 className="display"><span className="block">For the</span> <span className="block italic">birthday girl.</span></h2>
              <p className="lede mt-6">Leave a private birthday wish with your RSVP. Share a favorite photo before or after the celebration.</p>
              <p className="mt-6 text-muted">{d.guest ? `Your invitation code is already in, ${firstName(d.guest.name)}. Only Lisa and the host will see what you send.` : 'Enter your invitation code to submit a private memory.'}</p>
              <p className="mt-8 font-sign text-7xl text-accent" aria-hidden>with love</p>
            </div>
            <Letters letters={d.letters} preview={preview} />
          </div>
        </Section>

        {!after && gallery}

        {/* ── FAQ ── */}
        <Section id="faq" tone="night">
          <div className="split grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
            <div><p className="mb-4 text-sm tracking-[0.14em] text-accent">BEFORE YOU BOARD</p><h2 className="display">Good to know.</h2></div>
            <div className="border-t border-rule">
              {d.faqs.map((f) => (
                <details key={f.key} className="group border-b border-rule">
                  <summary className="title flex cursor-pointer list-none items-center justify-between gap-6 py-6 [&::-webkit-details-marker]:hidden">{f.q}<span aria-hidden className="font-sans text-2xl text-accent transition-transform duration-300 group-open:rotate-45">+</span></summary>
                  <p className="lede whitespace-pre-line pb-7">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Section>
      </main>

      <footer className="tone-night relative overflow-hidden pb-32 pt-10 text-center md:pb-20">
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
