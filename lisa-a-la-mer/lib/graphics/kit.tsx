import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import QRCode from 'qrcode'
import sharp from 'sharp'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { constellationSvg } from '../capricorn'
import { getSiteMedia } from '../event'
import { BUCKET } from '../media'
import { admin } from '../supabase'

export const C = { sea: '#DCE8D4', ocean: '#073F58', ivory: '#F7F3E9', gold: '#C5A572', navy: '#101B24', ink: '#0A0E15', heat: '#FF6F55', blush: '#FFB7A3', wine: '#5A0D1C' }
const asset = (p: string) => readFile(path.join(process.cwd(), 'assets', p))

const FONTS = [
  ['Bodoni', 'bodoni-moda-latin-400-normal', 400, 'normal'], ['Bodoni', 'bodoni-moda-latin-500-normal', 500, 'normal'],
  ['Bodoni', 'bodoni-moda-latin-400-italic', 400, 'italic'],
  ['Manrope', 'manrope-latin-400-normal', 400, 'normal'], ['Manrope', 'manrope-latin-600-normal', 600, 'normal'],
  ['Signature', 'mrs-saint-delafield-latin-400-normal', 400, 'normal'],
] as const
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 500 | 600; style: 'normal' | 'italic' }[]> | undefined
const loadFonts = () => (fonts ??= Promise.all(FONTS.map(async ([name, file, weight, style]) => ({ name, weight, style, data: await asset(`fonts/${file}.woff`) }))))

const dataUri = (buf: Buffer, mime = 'image/jpeg') => `data:${mime};base64,${buf.toString('base64')}`

/** Lisa's portrait, cropped to fill. Only ever resized and cropped, never retouched. */
export async function portrait(width: number, height: number, focusX: number, focusY: number): Promise<string | null> {
  const hero = (await getSiteMedia()).hero
  if (!hero) return null
  const { data, error } = await admin().storage.from(BUCKET).download(hero.path)
  if (error) throw new Error(error.message)
  const src = sharp(Buffer.from(await data.arrayBuffer())).rotate()
  const oriented = await src.toBuffer({ resolveWithObject: true })
  const scale = Math.max(width / oriented.info.width, height / oriented.info.height)
  const w = Math.ceil(oriented.info.width * scale), h = Math.ceil(oriented.info.height * scale)
  return dataUri(await sharp(oriented.data).resize(w, h)
    .extract({ left: Math.round((w - width) * focusX), top: Math.round((h - height) * focusY), width, height }).jpeg({ quality: 92 }).toBuffer())
}

export async function ocean(name: 'miami-dusk' | 'miami-night', width: number, height: number, position = 'centre') {
  return dataUri(await sharp(await asset(`textures/${name}.jpg`)).resize(width, height, { fit: 'cover', position }).jpeg({ quality: 90 }).toBuffer())
}

/** Palm shadow, thrown from the top right corner. */
export async function palm(size: number) {
  return dataUri(await sharp(await asset('textures/palm.png')).resize(size, size).png({ palette: true }).toBuffer(), 'image/png')
}

export const constellation = (color = C.gold) => dataUri(Buffer.from(constellationSvg(color)), 'image/svg+xml')
export const qr = (text: string) => QRCode.toDataURL(text, { margin: 0, width: 600, errorCorrectionLevel: 'M', color: { dark: C.navy, light: '#0000' } })

export async function render(node: ReactElement, width: number, height: number): Promise<Buffer> {
  return Buffer.from(await new ImageResponse(node, { width, height, fonts: await loadFonts() }).arrayBuffer())
}

// ── building blocks (satori needs explicit flex everywhere) ──

export const Box = ({ children, ...style }: CSSProperties & { children?: ReactNode }) => <div style={{ display: 'flex', ...style }}>{children}</div>
export const Col = ({ children, ...style }: CSSProperties & { children?: ReactNode }) => <div style={{ display: 'flex', flexDirection: 'column', ...style }}>{children}</div>
export const Fill = ({ src, w, h }: { src: string; w: number; h: number }) => <img src={src} width={w} height={h} alt="" style={{ position: 'absolute', left: 0, top: 0 }} />
export const Shade = ({ g }: { g: string }) => <div style={{ display: 'flex', position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundImage: g }} />
export const Small = ({ children, color, size = 24 }: { children: ReactNode; color: string; size?: number }) => (
  <div style={{ display: 'flex', fontFamily: 'Manrope', fontWeight: 600, fontSize: size, letterSpacing: size * 0.02, color }}>{children}</div>
)

/** The lockup: LISA over à la Mer. */
export const Lockup = ({ size, color = C.ivory, accent = color }: { size: number; color?: string; accent?: string }) => (
  <Col alignItems="center" fontFamily="Bodoni" color={color} lineHeight={1}>
    <Box fontSize={size} letterSpacing={size * 0.05} marginRight={-size * 0.05} lineHeight={0.95}>LISA</Box>
    <Box fontSize={size * 0.4} fontStyle="italic" color={accent} marginTop={size * 0.02}>à la Mer</Box>
  </Col>
)
