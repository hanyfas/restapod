import { httpsCallable } from 'firebase/functions'
import { functions } from './firebase'

export interface IceServerConfig {
  iceServers: RTCIceServer[]
  relay: boolean
}

const requestIceServers = httpsCallable<{ callId: string }, IceServerConfig>(functions, 'iceServers')

export async function loadIceServers(callId: string): Promise<RTCIceServer[]> {
  const { data } = await requestIceServers({ callId })
  if (!Array.isArray(data.iceServers) || data.iceServers.length === 0) {
    throw new Error('The call service did not return a network route.')
  }
  return data.iceServers
}

export function candidatePayload(candidate: RTCIceCandidate): Record<string, string | number> {
  const json = candidate.toJSON()
  const payload: Record<string, string | number> = {}
  if (json.candidate) payload.candidate = json.candidate
  if (json.sdpMid) payload.sdpMid = json.sdpMid
  if (json.sdpMLineIndex != null) payload.sdpMLineIndex = json.sdpMLineIndex
  if (json.usernameFragment) payload.usernameFragment = json.usernameFragment
  return payload
}
