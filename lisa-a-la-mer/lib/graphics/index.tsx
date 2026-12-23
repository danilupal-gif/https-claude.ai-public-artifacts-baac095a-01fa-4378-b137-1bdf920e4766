import 'server-only'
import { siteUrl } from '../env'
import { address, type ReadyEvent } from '../event'
import { clock, longDate } from '../time'
import { guestName, type Guest } from '../types'
import { Box, C, Col, constellation, Fill, Lockup, ocean, palm, portrait, qr, render, Shade, Small } from './kit'

const hm = (t: string) => clock(t).split(' ') as [string, string]

export async function boardingPass(e: ReadyEvent, g: { name: string; confirmation: string; token: string | null }): Promise<Buffer> {
  const [W, H] = [1080, 1920]
  const [time, ampm] = hm(e.arrival_time)
  const sea = await ocean('miami-dusk', W, 1000)
  const code = g.token ? await qr(`${siteUrl()}/host/check-in/${g.token}`) : null
  const Field = ({ label, value }: { label: string; value: string }) => (
    <Col><Small size={22} color="#5b6b70">{label}</Small><Box fontFamily="Bodoni" fontSize={38} color={C.navy} marginTop={4}>{value}</Box></Col>
  )
  const nameSize = g.name.length > 26 ? 50 : g.name.length > 18 ? 62 : 78
  return render(
    <Box width={W} height={H} backgroundColor={C.ink} padding={48}>
      <Col width={W - 96} height={H - 96} backgroundColor={C.ivory} borderRadius={28} overflow="hidden" position="relative">
        <Box width={W - 96} height={690} flexShrink={0} overflow="hidden" position="relative">
          <img src={sea} width={W - 96} height={1000} alt="" style={{ position: 'absolute', top: 0, left: 0 }} />
          <Shade g="linear-gradient(180deg, rgba(10,14,21,.55) 0%, rgba(10,14,21,.10) 50%, rgba(10,14,21,.72) 100%)" />
          <img src={constellation(C.ivory)} width={420} height={294} alt="" style={{ position: 'absolute', right: 30, top: 24, opacity: 0.32 }} />
          <Col position="absolute" left={56} top={52}><Small size={26} color={C.ivory}>VIP boarding pass</Small></Col>
          <Col position="absolute" left={0} right={0} top={104} alignItems="center"><Lockup size={190} /></Col>
          <Col position="absolute" left={56} bottom={44}>
            <Small size={22} color={C.ivory}>Guest</Small>
            <Box fontFamily="Bodoni" fontSize={nameSize} color={C.ivory} lineHeight={1.1} maxWidth={860}>{g.name}</Box>
          </Col>
        </Box>
        <Col padding="46px 56px 0">
          <Small size={24} color={C.wine}>Be at the dock</Small>
          <Box alignItems="flex-end" marginTop={2}>
            <Box fontFamily="Bodoni" fontSize={232} color={C.navy} lineHeight={0.95} letterSpacing={-6}>{time}</Box>
            <Col marginLeft={24} marginBottom={24}>
              <Box fontFamily="Bodoni" fontSize={60} color={C.navy} lineHeight={1}>{ampm}</Box>
              <Box fontFamily="Bodoni" fontStyle="italic" fontSize={60} color="#C93A25" lineHeight={1.1}>sharp</Box>
            </Col>
          </Box>
          <Box marginTop={44} justifyContent="space-between">
            <Field label="Date" value={longDate(e.event_date, { weekday: false })} />
            <Field label="Departs" value={clock(e.departure_time)} />
            <Field label="Returns" value={clock(e.return_time)} />
          </Box>
          <Box marginTop={44} justifyContent="space-between">
            <Field label="Destination" value="Miami, Florida" />
            <Field label="Yacht" value={e.yacht_name ?? 'To be announced'} />
          </Box>
        </Col>
        <Box position="absolute" left={0} right={0} bottom={400} height={0} borderTop={`3px dashed ${C.gold}`} />
        <Box position="absolute" left={-28} bottom={373} width={56} height={56} borderRadius={56} backgroundColor={C.ink} />
        <Box position="absolute" right={-28} bottom={373} width={56} height={56} borderRadius={56} backgroundColor={C.ink} />
        <Box position="absolute" left={56} right={56} bottom={56} height={290} justifyContent="space-between" alignItems="center">
          <Col maxWidth={560}>
            <Box fontFamily="Bodoni" fontStyle="italic" fontSize={62} color={C.wine} lineHeight={1.05}>Don’t miss the boat.</Box>
            <Box marginTop={28}><Small size={22} color="#5b6b70">Confirmation</Small></Box>
            <Box fontFamily="Manrope" fontWeight={600} fontSize={40} letterSpacing={3} color={C.navy}>{g.confirmation}</Box>
          </Col>
          {code ? <img src={code} width={270} height={270} alt="" /> : <Box width={270} height={270} border={`3px solid ${C.gold}`} alignItems="center" justifyContent="center"><Small size={24} color="#5b6b70">Guest QR</Small></Box>}
        </Box>
      </Col>
    </Box>, W, H)
}

export const guestPass = (e: ReadyEvent, g: Guest) =>
  boardingPass(e, { name: guestName(g), confirmation: g.confirmation_no!, token: g.pass_token })

/** Two graceful lines for the shareable cards, only for what the host has filled in. */
const hosting = (e: ReadyEvent) => [e.drinks_note && 'BYOB, so bring the bottle you love.', e.dining_note && 'We’ll dock to dine, each guest covering their own meal.'].filter((l): l is string => !!l)

async function invitation(e: ReadyEvent, tall: boolean) {
  const [W, H] = [1080, tall ? 1920 : 1350]
  const photo = await portrait(W, H, tall ? 0.72 : 0.5, tall ? 0.5 : 0.12)
  return render(
    <Box width={W} height={H} position="relative">
      <Fill src={photo ?? (await ocean('miami-dusk', W, H))} w={W} h={H} />
      <Shade g={tall
        ? 'linear-gradient(180deg, rgba(10,14,21,.60) 0%, rgba(10,14,21,.16) 24%, rgba(10,14,21,0) 36%, rgba(10,14,21,0) 58%, rgba(10,14,21,.92) 82%, rgba(10,14,21,.98) 100%)'
        : 'linear-gradient(180deg, rgba(10,14,21,.60) 0%, rgba(10,14,21,.14) 25%, rgba(10,14,21,0) 36%, rgba(10,14,21,0) 52%, rgba(10,14,21,.92) 77%, rgba(10,14,21,.98) 100%)'} />
      <Col position="absolute" top={tall ? 70 : 32} left={0} right={0} alignItems="center">
        <Small size={tall ? 26 : 22} color={C.ivory}>Private invitation</Small>
        <Box marginTop={tall ? 10 : 2}><Lockup size={tall ? 236 : 178} /></Box>
      </Col>
      <Col position="absolute" bottom={tall ? 110 : 40} left={64} right={64} alignItems="center" color={C.ivory} fontFamily="Bodoni">
        <Box fontStyle="italic" fontSize={tall ? 46 : 38}>Born on Christmas. Celebrated in Paradise.</Box>
        <Box width={90} height={3} backgroundColor={C.heat} margin={tall ? '34px 0' : '20px 0'} />
        <Box fontSize={tall ? 62 : 54}>{longDate(e.event_date)}</Box>
        <Box fontFamily="Manrope" fontSize={tall ? 31 : 28} marginTop={14}>{`At the dock by ${clock(e.arrival_time)} sharp. Key Biscayne, Miami.`}</Box>
        {hosting(e).length > 0 && <Col alignItems="center" fontStyle="italic" fontSize={tall ? 37 : 32} lineHeight={1.3} marginTop={tall ? 24 : 12}>{hosting(e).map((l) => <Box key={l}>{l}</Box>)}</Col>}
        <Box fontFamily="Manrope" fontSize={tall ? 31 : 28} marginTop={tall ? 20 : 12} color={C.blush}>{`RSVP by ${longDate(e.rsvp_deadline, { weekday: false })}`}</Box>
      </Col>
    </Box>, W, H)
}

async function rsvpReminder(e: ReadyEvent, last: boolean) {
  const [W, H] = [1080, 1350]
  const sea = await ocean(last ? 'miami-night' : 'miami-dusk', W, H, 'left')
  return render(
    <Box width={W} height={H} position="relative">
      <Fill src={sea} w={W} h={H} />
      <Shade g={'linear-gradient(180deg, rgba(10,14,21,.35) 0%, rgba(10,14,21,.05) 34%, rgba(10,14,21,.42) 56%, rgba(10,14,21,.86) 100%)'} />
      <Col position="absolute" left={0} right={0} top={0} bottom={0} alignItems="center" justifyContent="space-between" padding="76px 70px" fontFamily="Bodoni" color={C.ivory}>
        <Lockup size={120} />
        <Col alignItems="center" marginTop={last ? 380 : 330}>
          <Box fontStyle="italic" fontSize={64} color={C.blush}>{last ? 'Last call.' : 'Your presence is requested.'}</Box>
          <Box fontSize={150} lineHeight={1} marginTop={26} textAlign="center" justifyContent="center">{last ? 'RSVP tonight' : 'Kindly RSVP'}</Box>
          <Box fontSize={58} marginTop={26}>{last ? 'before midnight' : `by ${longDate(e.rsvp_deadline)}`}</Box>
        </Col>
        <Box fontFamily="Manrope" fontSize={30} textAlign="center">{last ? 'Limited space on board. Use your personal invitation link.' : 'Reply through your personal invitation link.'}</Box>
      </Col>
    </Box>, W, H)
}

async function dayOf(e: ReadyEvent) {
  const [W, H] = [1080, 1920]
  const [time, ampm] = hm(e.arrival_time)
  return render(
    <Box width={W} height={H} position="relative">
      <Shade g="linear-gradient(200deg, #FF8A66 0%, #FF6F55 45%, #E9503F 100%)" />
      <img src={await palm(1180)} width={1180} height={1180} alt="" style={{ position: 'absolute', right: -60, top: -20, opacity: 0.24 }} />
      <Col position="absolute" left={0} right={0} top={0} bottom={0} alignItems="center" justifyContent="space-between" padding="110px 60px 120px" color="#1B080D" fontFamily="Bodoni">
        <Lockup size={150} color="#1B080D" />
        <Col alignItems="center">
          <Box fontStyle="italic" fontSize={74}>Today. At the dock by</Box>
          <Box fontSize={400} lineHeight={0.95} letterSpacing={-14} marginTop={20}>{time}</Box>
          <Box fontSize={96} lineHeight={1} marginTop={10}>{ampm}<span style={{ fontStyle: 'italic', color: C.wine, marginLeft: 26 }}>sharp</span></Box>
        </Col>
        <Col alignItems="center">
          <Box fontSize={66} textAlign="center" lineHeight={1.1}>The yacht waits for no one.</Box>
          <Box fontFamily="Manrope" fontSize={34} marginTop={26}>{`We set sail at ${clock(e.departure_time)}.${e.drinks_note ? ' It’s BYOB, so bring the bottle you love.' : ''}`}</Box>
          {e.dining_note && <Box fontFamily="Manrope" fontSize={34} marginTop={8}>We’ll dock to dine, each guest covering their own meal.</Box>}
          <Box fontFamily="Manrope" fontWeight={600} fontSize={34} marginTop={34} textAlign="center" justifyContent="center" maxWidth={820}>{address(e)}</Box>
        </Col>
      </Col>
    </Box>, W, H)
}

async function galleryCard() {
  const [W, H] = [1080, 1350]
  return render(
    <Col width={W} height={H} backgroundColor={C.heat} alignItems="center" justifyContent="space-between" padding="80px 70px" fontFamily="Bodoni" color="#1B080D">
      <Lockup size={130} color="#1B080D" />
      <Col alignItems="center">
        <Box fontStyle="italic" fontSize={76} marginBottom={40}>Paparazzi at Sea</Box>
        <img src={await qr(`${siteUrl()}/gallery`)} width={500} height={500} alt="" />
      </Col>
      <Col alignItems="center"><Box fontFamily="Manrope" fontSize={32} textAlign="center">Scan to share your photos and videos with Lisa.</Box>
        <Box fontFamily="Manrope" fontSize={28} marginTop={12}>#LisaALaMer</Box></Col>
    </Col>, W, H)
}

/** What a chat app shows when a link is pasted. Public, so it names no place, time or person beyond the title. */
export async function linkPreview() {
  const [W, H] = [1200, 630]
  return render(
    <Box width={W} height={H} position="relative">
      <Fill src={await ocean('miami-night', W, H)} w={W} h={H} />
      <Shade g="linear-gradient(180deg, rgba(10,14,21,.30), rgba(10,14,21,.35) 60%, rgba(10,14,21,.65))" />
      <Col position="absolute" left={0} top={0} right={0} bottom={0} alignItems="center" justifyContent="center">
        <Small size={26} color={C.ivory}>Private invitation</Small><Box marginTop={18}><Lockup size={230} /></Box>
      </Col>
    </Box>, W, H)
}

export const GRAPHICS = {
  invitation: { label: 'Invitation for texts & WhatsApp', size: '1080 × 1350', make: (e: ReadyEvent) => invitation(e, false) },
  story: { label: 'Story invitation (9:16)', size: '1080 × 1920', make: (e: ReadyEvent) => invitation(e, true) },
  'rsvp-reminder': { label: 'RSVP reminder', size: '1080 × 1350', make: (e: ReadyEvent) => rsvpReminder(e, false) },
  'rsvp-last-call': { label: 'RSVP last call', size: '1080 × 1350', make: (e: ReadyEvent) => rsvpReminder(e, true) },
  'day-of': { label: 'Day-of reminder', size: '1080 × 1920', make: dayOf },
  'boarding-pass': { label: 'Boarding pass template', size: '1080 × 1920', make: (e: ReadyEvent) => boardingPass(e, { name: 'Guest Name', confirmation: 'LALM-XXXXX', token: null }) },
  gallery: { label: 'Onboard gallery QR card', size: '1080 × 1350', make: galleryCard },
} as const
export type GraphicKind = keyof typeof GRAPHICS
