import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { CallProvider } from './call/CallProvider'
import { firebaseConfigured } from './lib/firebase'
import { AppLayout, RequireOwner } from './pages/AppLayout'
import { DashboardPage } from './pages/DashboardPage'
import { EditorPage } from './pages/EditorPage'
import { WidgetsPage } from './pages/WidgetsPage'
import { ChatPage } from './pages/ChatPage'
import { InboxPage } from './pages/InboxPage'
import { GalleryPage } from './pages/GalleryPage'
import { PdfPage } from './pages/PdfPage'
import { PublicPage } from './pages/PublicPage'
import { SignInPage } from './pages/SignInPage'

export default function App() {
  if (!firebaseConfigured) return <SetupScreen />
  return (
    <AuthProvider>
      <CallProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<SignInPage />} />
            <Route
              path="/app"
              element={
                <RequireOwner>
                  <AppLayout />
                </RequireOwner>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="edit" element={<EditorPage />} />
              <Route path="widgets" element={<WidgetsPage />} />
              <Route path="chat" element={<ChatPage />} />
              <Route path="inbox" element={<InboxPage />} />
            </Route>
            <Route path="/p/:slug/images/:widgetId" element={<GalleryPage />} />
            <Route path="/p/:slug/images" element={<GalleryPage />} />
            <Route path="/p/:slug/pdf/:widgetId" element={<PdfPage />} />
            <Route path="/p/:slug/pdf" element={<PdfPage />} />
            <Route path="/p/:slug" element={<PublicPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </CallProvider>
    </AuthProvider>
  )
}

function SetupScreen() {
  return (
    <main className="mx-auto max-w-lg px-6 py-16 text-stone-100">
      <h1 className="font-display text-4xl">Connect Firebase</h1>
      <p className="mt-3 text-stone-300">
        Copy <code>.env.example</code> to <code>.env.local</code> and add the web app config from your Firebase project. For local development, set <code>VITE_USE_EMULATORS=true</code> and start the emulators.
      </p>
    </main>
  )
}
