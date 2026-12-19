import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { signOut } from 'firebase/auth'
import { useAuth } from '../auth/AuthProvider'
import { useCall } from '../call/CallProvider'
import { auth } from '../lib/firebase'
import { errorMessage } from '../lib/errors'
import { NotificationBell } from '../components/NotificationBell'
import { ensurePage, watchPage } from '../lib/pages'
import type { PageRecord } from '../lib/types'

interface OwnerPageValue {
  page: PageRecord | null
  loading: boolean
}

const OwnerPageContext = createContext<OwnerPageValue>({ page: null, loading: true })

export function useOwnerPage() {
  return useContext(OwnerPageContext)
}

export function AppLayout() {
  const { user } = useAuth()
  const { startPresence, stopPresence } = useCall()
  const [page, setPage] = useState<PageRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!user || user.isAnonymous) return
    let unsub = () => {}
    let closed = false
    ensurePage(user)
      .then(() => {
        if (closed) return
        unsub = watchPage(user.uid, (next) => {
          setPage(next)
          setError('')
          setLoading(false)
        })
      })
      .catch((caught) => {
        console.error(caught)
        setError(errorMessage(caught, 'Could not open your page.'))
        setLoading(false)
      })
    return () => {
      closed = true
      unsub()
    }
  }, [user, attempt])

  const pageId = page?.id
  useEffect(() => {
    if (!pageId) return
    startPresence(pageId)
    return () => stopPresence()
  }, [pageId, startPresence, stopPresence])

  return (
    <OwnerPageContext.Provider value={{ page, loading }}>
      <div className="min-h-screen">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
          <Link to="/app" className="font-display text-2xl text-stone-50">Restapod</Link>
          <nav className="flex items-center gap-2 text-sm">
            <NavLink to="/app" end className={navClass}>Home</NavLink>
            <NavLink to="/app/edit" className={navClass}>Edit</NavLink>
            <NavLink to="/app/chat" className={navClass}>Chat</NavLink>
            <NavLink to="/app/inbox" className={navClass}>Inbox</NavLink>
            {page && <NotificationBell pageId={page.id} ownerId={page.ownerId} />}
            <SignOutButton />
          </nav>
        </header>
        <div className="mx-auto max-w-6xl px-5 pb-16">
          {error && (
            <div className="mb-4 max-w-xl rounded-2xl bg-stone-900 p-4 text-red-300" role="alert">
              <p>{error}</p>
              <p className="mt-3 flex flex-wrap gap-3 text-sm">
                {error.includes('Firestore') && (
                  <a className="text-stone-100 underline" href="https://console.firebase.google.com/project/restapod/firestore" target="_blank" rel="noreferrer">
                    Open Firestore in the Firebase console
                  </a>
                )}
                <button
                  type="button"
                  className="rounded-full bg-stone-100 px-3 py-1 text-stone-950"
                  onClick={() => {
                    setLoading(true)
                    setError('')
                    setAttempt((value) => value + 1)
                  }}
                >
                  Retry
                </button>
              </p>
            </div>
          )}
          {loading ? <p className="text-stone-300">Loading your page…</p> : error ? null : <Outlet />}
        </div>
      </div>
    </OwnerPageContext.Provider>
  )
}

function SignOutButton() {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      className="rounded-full px-3 py-2 text-stone-300"
      onClick={() => {
        void signOut(auth).then(() => navigate('/'))
      }}
    >
      Sign out
    </button>
  )
}

function navClass({ isActive }: { isActive: boolean }) {
  return `rounded-full px-3 py-2 ${isActive ? 'bg-stone-100 text-stone-950' : 'text-stone-300'}`
}

export function LoadingScreen({ label = 'Loading…' }: { label?: string }) {
  return <p className="text-stone-300">{label}</p>
}

export function RequireOwner({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  if (!ready) return <main className="p-8"><LoadingScreen /></main>
  if (!user || user.isAnonymous) return <NavigateReplace />
  return children
}

function NavigateReplace() {
  return <Navigate to="/" replace />
}
