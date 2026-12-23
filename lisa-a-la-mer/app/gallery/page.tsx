import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Gallery } from '@/components/social'
import { viewer } from '@/lib/access'
import { loadInvitation } from '@/lib/invitation'

/** Where the onboard QR code lands: straight to the camera roll. */
export default async function GalleryPage() {
  const v = await viewer()
  if (!v?.guest) redirect('/')
  const d = await loadInvitation(v.event, v.guest)
  return (
    <main className="tone-night min-h-dvh py-10">
      <div className="shell">
        <Link href="/" className="link inline-flex min-h-11 items-center text-sm font-semibold">Back to the invitation</Link>
        <h1 className="display mb-10 mt-6">Paparazzi at Sea</h1>
        <Gallery items={d.gallery} open={d.galleryOpen} after={d.phase === 'after'} preview={false} arrival={d.arrival} />
      </div>
    </main>
  )
}
