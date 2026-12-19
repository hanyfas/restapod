import { Link } from 'react-router-dom'
import { QrCard } from '../components/QrCard'
import { SubQrManager } from '../components/SubQrManager'
import { useOwnerPage } from './AppLayout'

export function DashboardPage() {
  const { page } = useOwnerPage()
  if (!page) return <p>Your page is not ready yet.</p>

  return (
    <div className="grid gap-6" data-testid="dashboard" data-page-id={page.id}>
      <div>
        <p className="text-sm uppercase tracking-[0.2em] text-orange-300">Receiving</p>
        <h1 className="mt-2 font-display text-4xl text-stone-50 sm:text-5xl">{page.title}</h1>
        <p className="mt-2 max-w-xl text-stone-300">Keep this tab open to answer audio and video calls. Messages, photos, videos, voice messages, and switch commands wait in the inbox.</p>
      </div>
      {page.published ? (
        <>
          <QrCard slug={page.slug} />
          <SubQrManager uid={page.ownerId} slug={page.slug} subQrs={page.subQrs} />
        </>
      ) : <p className="rounded-3xl bg-stone-900 p-5 text-stone-200">This page is hidden. Publish it from the editor to share the QR code.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/app/edit" className="rounded-[1.5rem] bg-stone-900 p-5 text-stone-50" data-testid="open-editor">
          <span className="font-display text-2xl sm:text-3xl">Edit page</span>
          <span className="mt-2 block text-stone-300">Title, colors, background, and pictures.</span>
        </Link>
        <Link to="/app/widgets" className="rounded-[1.5rem] bg-stone-900 p-5 text-stone-50" data-testid="open-widgets">
          <span className="font-display text-2xl sm:text-3xl">Widgets</span>
          <span className="mt-2 block text-stone-300">Add, arrange, and set up what visitors can do.</span>
        </Link>
        <Link to="/app/inbox" className="rounded-[1.5rem] bg-stone-900 p-5 text-stone-50 sm:col-span-2" data-testid="open-inbox">
          <span className="font-display text-2xl sm:text-3xl">Inbox</span>
          <span className="mt-2 block text-stone-300">Messages, media, calls, and commands.</span>
        </Link>
      </div>
    </div>
  )
}
