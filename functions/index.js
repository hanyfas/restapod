import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/https'
import { defineSecret } from 'firebase-functions/params'

initializeApp()

const turnKeyId = defineSecret('TURN_KEY_ID')
const turnKeyToken = defineSecret('TURN_KEY_API_TOKEN')

const stunServers = [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
]

function secretValue(secret) {
  try {
    return String(secret.value() ?? '').trim()
  } catch {
    return ''
  }
}

async function cloudflareIceServers(callId) {
  const keyId = secretValue(turnKeyId)
  const token = secretValue(turnKeyToken)
  if (!keyId || !token) return null

  const response = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'RestapodTurn/1.0',
    },
    body: JSON.stringify({ ttl: 7200, customIdentifier: callId.slice(0, 64) }),
  })
  if (!response.ok) {
    console.error('Cloudflare TURN credential request failed', response.status)
    throw new HttpsError('unavailable', 'The call relay could not issue credentials.')
  }
  const body = await response.json()
  if (!Array.isArray(body.iceServers) || body.iceServers.length === 0) {
    throw new HttpsError('unavailable', 'The call relay returned no servers.')
  }
  return body.iceServers
}

export const iceServers = onCall({ secrets: [turnKeyId, turnKeyToken], cors: true }, async (request) => {
  const uid = request.auth?.uid
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.')

  const callId = String(request.data?.callId ?? '')
  if (!/^[A-Za-z0-9]{10,40}$/.test(callId)) throw new HttpsError('invalid-argument', 'Missing call id.')

  const snap = await getFirestore().doc(`calls/${callId}`).get()
  if (!snap.exists) throw new HttpsError('not-found', 'This call no longer exists.')
  const call = snap.data()

  const role = call.callerId === uid ? 'caller' : call.ownerId === uid ? 'owner' : null
  if (!role) throw new HttpsError('permission-denied', 'You are not part of this call.')
  if (call.status !== 'ringing' && call.status !== 'active') {
    throw new HttpsError('failed-precondition', 'This call has already ended.')
  }

  const relayServers = await cloudflareIceServers(callId)
  if (relayServers) return { iceServers: relayServers, relay: true }

  if (process.env.FUNCTIONS_EMULATOR === 'true') {
    return { iceServers: stunServers, relay: false }
  }

  throw new HttpsError('failed-precondition', 'The call relay is not configured.')
})
