import type { Metadata, Viewport } from 'next'
import { Bodoni_Moda, Manrope, Mrs_Saint_Delafield } from 'next/font/google'
import './globals.css'

const bodoni = Bodoni_Moda({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-bodoni' })
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' })
const signature = Mrs_Saint_Delafield({ subsets: ['latin'], weight: '400', variable: '--font-signature' })

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
  title: 'Lisa à la Mer',
  description: 'A private invitation.',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false, noimageindex: true } },
  formatDetection: { telephone: false, address: false, date: false },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0a0e15' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bodoni.variable} ${manrope.variable} ${signature.variable}`} data-scroll-behavior="smooth">
      <body className="font-sans antialiased">{children}</body>
    </html>
  )
}
