import {
  addDoc,
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  updateDoc,
  type UpdateData,
  type DocumentData,
} from 'firebase/firestore'
import { db } from './firebase'
import { candidatePayload } from './ice'
import type { CallMedia, CallStatus } from './types'

export async function saveOffer(callId: string, offer: { type: 'offer'; sdp: string }, offerGen: number) {
  await updateDoc(doc(db, 'calls', callId), { offer, offerGen })
}

export async function saveAnswer(callId: string, answer: { type: 'answer'; sdp: string }, answerGen: number) {
  await updateDoc(doc(db, 'calls', callId), { status: 'active', answer, answerGen })
}

export async function addCallerCandidate(callId: string, candidate: RTCIceCandidate) {
  const payload = candidatePayload(candidate)
  if (!payload.candidate) return
  await addDoc(collection(db, 'calls', callId, 'callerCandidates'), payload)
}

export async function addOwnerCandidate(callId: string, candidate: RTCIceCandidate) {
  const payload = candidatePayload(candidate)
  if (!payload.candidate) return
  await addDoc(collection(db, 'calls', callId, 'ownerCandidates'), payload)
}

export function callSummary(media: CallMedia, status: CallStatus | string): string {
  const kind = media === 'video' ? 'Video call' : 'Audio call'
  if (status === 'missed') return `${kind} missed`
  if (status === 'declined') return `${kind} declined`
  if (status === 'ended') return `${kind} ended`
  return kind
}

export async function settleCall(callId: string, nextStatus: 'ended' | 'missed' | 'declined') {
  const callRef = doc(db, 'calls', callId)
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(callRef)
    if (!snap.exists()) return
    const data = snap.data()
    const status = data.status === 'ringing' || data.status === 'active' ? nextStatus : String(data.status)
    const patch: UpdateData<DocumentData> = {}
    if (data.status === 'ringing' || data.status === 'active') {
      patch.status = nextStatus
      patch.endedAt = serverTimestamp()
    }
    if (!data.inboxLogged) {
      patch.inboxLogged = true
      tx.set(doc(collection(db, 'pages', String(data.pageId), 'inbox')), {
        type: 'call',
        callerId: data.callerId,
        callerName: data.callerName || 'Visitor',
        text: callSummary(data.media, status),
        mediaPath: '',
        mediaUrl: '',
        callStatus: status,
        command: '',
        callId,
        codeId: typeof data.codeId === 'string' ? data.codeId : '',
        createdAt: serverTimestamp(),
        read: false,
      })
    }
    if (Object.keys(patch).length > 0) tx.update(callRef, patch)
  })
}
