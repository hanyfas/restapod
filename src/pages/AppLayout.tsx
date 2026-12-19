import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { signOut } from 'firebase/auth'
import { Menu, X } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { useCall } from '../call/CallProvider'
import { auth } from '../lib/firebase'
import { errorMessage } from '../lib/errors'
import { NotificationBell } from '../components/NotificationBell'
import { ensurePage, watchPage } from '../lib/pages'
import type { PageRecord } from '../lib/types'

const tabs = [
  { to: '/app', label: 'Home', end: true },
  { to: '/app/edit', label: 'Edit', end: false },
  { to: '/app/widgets', label: 'Widgets', end: false },
  { to: '/app/chat', label: 'Chat', end: false },
  { to: '/app/inbox', label: 'Inbox', end: false },
] as const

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
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!menuOpen) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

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
      <div className="min-h-dvh">
        <header className="sticky top-0 z-20 border-b border-white/5 bg-[#14120f]/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-5">
            <Link to="/app" className="min-w-0">
              <img src="/logo.png" alt="Restapod" className="h-8 w-auto sm:h-10" />
            </Link>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <nav className="hidden items-center gap-2 text-sm md:flex">
                {tabs.map((tab) => (
                  <NavLink key={tab.to} to={tab.to} end={tab.end} className={navClass}>{tab.label}</NavLink>
                ))}
              </nav>
              {page && <NotificationBell pageId={page.id} ownerId={page.ownerId} />}
              <div className="hidden md:block">
                <SignOutButton />
              </div>
              <button
                type="button"
                className="rounded-full p-2 text-stone-100 md:hidden"
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={menuOpen}
                aria-controls="owner-menu"
                data-testid="owner-menu-button"
                onClick={() => setMenuOpen((value) => !value)}
              >
                {menuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
          {menuOpen && (
            <nav id="owner-menu" className="border-t border-white/5 px-4 py-3 md:hidden" aria-label="Main">
              <div className="mx-auto flex max-w-6xl flex-col gap-1">
                {tabs.map((tab) => (
                  <NavLink
                    key={tab.to}
                    to={tab.to}
                    end={tab.end}
                    className={({ isActive }) => `rounded-2xl px-4 py-3 text-base ${isActive ? 'bg-stone-100 text-stone-950' : 'text-stone-200'}`}
                    onClick={() => setMenuOpen(false)}
                  >
                    {tab.label}
                  </NavLink>
                ))}
                <SignOutButton className="rounded-2xl px-4 py-3 text-left text-base text-stone-300" />
              </div>
            </nav>
          )}
        </header>
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-5 md:pt-8">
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

function SignOutButton({ className = 'rounded-full px-2 py-2 text-sm text-stone-300 sm:px-3' }: { className?: string }) {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      className={className}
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
