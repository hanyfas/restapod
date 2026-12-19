import { useEffect, useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, updateProfile } from 'firebase/auth'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { auth } from '../lib/firebase'
import { errorMessage } from '../lib/errors'

export function SignInPage() {
  const { user, ready } = useAuth()
  const [mode, setMode] = useState<'sign-in' | 'create'>('create')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = 'Restapod'
  }, [])

  if (ready && user && !user.isAnonymous) return <Navigate to="/app" replace />

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'create') {
        const trimmed = name.trim()
        if (!trimmed) throw new Error('Add your name.')
        sessionStorage.setItem('restapod.signupName', trimmed)
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password)
        await updateProfile(credential.user, { displayName: trimmed })
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password)
      }
    } catch (caught) {
      setError(errorMessage(caught))
      setBusy(false)
    }
  }

  async function onGoogle() {
    setError('')
    setBusy(true)
    try {
      await signInWithPopup(auth, new GoogleAuthProvider())
    } catch (caught) {
      setError(errorMessage(caught))
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-5 sm:py-10">
        <div className="grid w-full gap-8 lg:grid-cols-2 lg:gap-10">
          <section>
            <img src="/logo.png" alt="Restapod" className="h-auto w-full max-w-md" />
            <h1 className="mt-5 max-w-md font-display text-4xl leading-tight text-stone-50 sm:text-5xl">A page for anyone who scans your code.</h1>
            <p className="mt-4 max-w-md text-base text-stone-300 sm:text-lg">
              Add calls, messages, WhatsApp, photos, and a switch. Style the page, then share one QR code.
            </p>
          </section>
          <form onSubmit={onSubmit} className="rounded-[2rem] bg-stone-900 p-5 shadow-2xl sm:p-6" data-testid="auth-form">
            <div className="mb-5 flex gap-2 rounded-full bg-stone-950 p-1">
              <button type="button" className={tabClass(mode === 'create')} onClick={() => setMode('create')} data-testid="show-create">
                Create account
              </button>
              <button type="button" className={tabClass(mode === 'sign-in')} onClick={() => setMode('sign-in')} data-testid="show-sign-in">
                Sign in
              </button>
            </div>
            {mode === 'create' && (
              <Field label="Name" value={name} onChange={setName} autoComplete="name" testId="auth-name" />
            )}
            <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" testId="auth-email" />
            <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete={mode === 'create' ? 'new-password' : 'current-password'} testId="auth-password" />
            {error && <p className="mb-3 text-sm text-red-300" role="alert">{error}</p>}
            <button type="submit" disabled={busy} className="w-full rounded-full bg-orange-700 py-3 font-medium text-white disabled:opacity-60" data-testid="auth-submit">
              {mode === 'create' ? 'Create your page' : 'Sign in'}
            </button>
            <button type="button" disabled={busy} onClick={() => void onGoogle()} className="mt-3 w-full rounded-full border border-stone-700 py-3" data-testid="auth-google">
              Continue with Google
            </button>
          </form>
        </div>
      </main>
      <footer className="border-t border-white/10 px-4 py-5 text-xs tracking-[0.16em] text-stone-400 uppercase sm:px-5">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p>All rights reserved © 2026 RESTAPOD</p>
          <p className="flex flex-wrap gap-x-5 gap-y-2">
            <span className="inline-flex items-center gap-2">
              Created by
              <a href="https://aliensminds.com" className="inline-flex items-center gap-2 text-stone-200 hover:text-white" target="_blank" rel="noreferrer">
                <img src="/aliensminds-mark.svg" alt="" className="h-5 w-auto" />
                AliensMinds
              </a>
            </span>
            <a href="mailto:info@aliensminds.com" className="text-stone-200 hover:text-white">
              Contact
            </a>
          </p>
        </div>
      </footer>
    </div>
  )
}

function tabClass(active: boolean) {
  return `flex-1 rounded-full py-2 text-sm ${active ? 'bg-stone-100 text-stone-950' : 'text-stone-300'}`
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  testId,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  autoComplete?: string
  testId: string
}) {
  return (
    <label className="mb-3 block text-sm text-stone-300">
      {label}
      <input
        type={type}
        value={value}
        autoComplete={autoComplete}
        required
        data-testid={testId}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-2xl border border-stone-700 bg-stone-950 px-4 py-3 text-stone-50 outline-none focus:border-orange-500"
      />
    </label>
  )
}
