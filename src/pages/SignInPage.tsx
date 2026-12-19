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
    <main className="mx-auto flex min-h-screen w-full max-w-6xl items-center px-5 py-10">
      <div className="grid w-full gap-10 lg:grid-cols-2">
        <section>
          <p className="text-sm uppercase tracking-[0.25em] text-orange-300">Restapod</p>
          <h1 className="mt-3 max-w-md font-display text-5xl leading-tight text-stone-50">A page for anyone who scans your code.</h1>
          <p className="mt-4 max-w-md text-lg text-stone-300">
            Add calls, messages, WhatsApp, photos, and a switch. Style the page, then share one QR code.
          </p>
        </section>
        <form onSubmit={onSubmit} className="rounded-[2rem] bg-stone-900 p-6 shadow-2xl" data-testid="auth-form">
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
