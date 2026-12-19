import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/https'
import { defineSecret } from 'firebase-functions/params'
import { AccessToken } from 'livekit-server-sdk'

initializeApp()

const livekitUrl = defineSecret('LIVEKIT_URL')
const livekitKey = defineSecret('LIVEKIT_API_KEY')
const livekitSecret = defineSecret('LIVEKIT_API_SECRET')

export const livekitToken = onCall({ secrets: [livekitUrl, livekitKey, livekitSecret], cors: true }, async (request) => {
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

  const token = new AccessToken(livekitKey.value().trim(), livekitSecret.value().trim(), {
    identity: `${role}-${uid}`,
    name: role === 'caller' ? String(call.callerName || 'Visitor') : 'Owner',
    ttl: '2h',
  })
  token.addGrant({
    room: `call-${callId}`,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
  })

  return { url: livekitUrl.value().trim(), token: await token.toJwt() }
})
