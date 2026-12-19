export function errorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (typeof error === 'object' && error && 'code' in error) {
    const code = String((error as { code: string }).code)
    switch (code) {
      case 'auth/email-already-in-use':
        return 'That email already has an account.'
      case 'auth/invalid-email':
        return 'Enter a valid email address.'
      case 'auth/weak-password':
        return 'Use at least 6 characters.'
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Email or password is incorrect.'
      case 'auth/popup-closed-by-user':
        return 'Google sign-in was closed.'
      case 'auth/unauthorized-domain':
        return 'This domain is not authorized in Firebase Auth.'
      case 'permission-denied':
        return 'That action is not allowed.'
      case 'unavailable':
        return 'Cloud Firestore is not available for this project yet. Create a Firestore database in the Firebase console, then retry.'
      default:
        break
    }
  }
  if (error instanceof Error && /client is offline/i.test(error.message)) {
    return 'Cloud Firestore is not available for this project yet. Create a Firestore database in the Firebase console, then retry.'
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export function isOwnerReachable(status: string | undefined, lastSeenMs: number | undefined, now = Date.now()): boolean {
  if (status !== 'available') return false
  if (!lastSeenMs) return false
  return now - lastSeenMs < 25_000
}
