import type { VideoQuality } from './types'

function videoConstraints(quality: VideoQuality): MediaTrackConstraints {
  return quality === 'high'
    ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }
    : { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 25 } }
}

export function requestCallMedia(sendVideo: boolean, quality: VideoQuality): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: sendVideo ? videoConstraints(quality) : false,
  })
}

export async function requestCallCamera(quality: VideoQuality): Promise<MediaStreamTrack> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: videoConstraints(quality),
  })
  const track = stream.getVideoTracks()[0]
  if (!track) throw new Error('No camera was found on this device.')
  return track
}

export async function applyVideoQuality(stream: MediaStream, quality: VideoQuality) {
  const track = stream.getVideoTracks()[0]
  if (!track) return
  try {
    await track.applyConstraints(videoConstraints(quality))
  } catch {
    // The camera can keep the size it already opened with.
  }
}

function preferH264(pc: RTCPeerConnection) {
  const capabilities = RTCRtpSender.getCapabilities?.('video')
  if (!capabilities) return
  const h264 = capabilities.codecs.filter((codec) => codec.mimeType.toLowerCase() === 'video/h264')
  if (h264.length === 0) return
  const rest = capabilities.codecs.filter((codec) => codec.mimeType.toLowerCase() !== 'video/h264')
  for (const transceiver of pc.getTransceivers()) {
    const kind = transceiver.sender.track?.kind ?? transceiver.receiver.track?.kind
    if (kind && kind !== 'video') continue
    try {
      transceiver.setCodecPreferences([...h264, ...rest])
    } catch {
      // Some browsers reject codec preferences before negotiation.
    }
  }
}

async function limitVideoBitrate(pc: RTCPeerConnection, quality: VideoQuality) {
  const sender = pc.getSenders().find((item) => item.track?.kind === 'video')
  if (!sender) return
  const parameters = sender.getParameters()
  if (!parameters.encodings.length) parameters.encodings = [{}]
  parameters.encodings[0].maxBitrate = quality === 'high' ? 1_700_000 : 800_000
  parameters.encodings[0].maxFramerate = quality === 'high' ? 30 : 25
  try {
    await sender.setParameters(parameters)
  } catch {
    // Bitrate limits are optional if the browser has not finished negotiation.
  }
}

export class PeerCall {
  readonly pc: RTCPeerConnection
  readonly remoteStream = new MediaStream()
  localStream: MediaStream | null = null
  private pending: RTCIceCandidateInit[] = []
  private remoteReady = false
  private lastRemoteSdp = ''
  private gotRemote = false
  private linked = false
  private closed = false
  private quality: VideoQuality = 'standard'
  private videoTransceiver: RTCRtpTransceiver | null = null
  private readonly onRemote: (stream: MediaStream) => void
  private readonly onLinked: () => void
  private readonly onFailed: () => void

  constructor(
    iceServers: RTCIceServer[],
    onRemote: (stream: MediaStream) => void,
    onLinked: () => void,
    onFailed: () => void,
  ) {
    this.onRemote = onRemote
    this.onLinked = onLinked
    this.onFailed = onFailed
    this.pc = new RTCPeerConnection({ iceServers, bundlePolicy: 'max-bundle' })
    this.pc.ontrack = (event) => {
      const tracks = event.streams[0]?.getTracks() ?? [event.track]
      for (const track of tracks) {
        if (!this.remoteStream.getTracks().some((item) => item.id === track.id)) {
          this.remoteStream.addTrack(track)
        }
      }
      this.gotRemote = true
      this.onRemote(new MediaStream(this.remoteStream.getTracks()))
      this.markLinked()
    }
    this.pc.onconnectionstatechange = () => {
      if (this.closed) return
      if (this.pc.connectionState === 'connected') this.markLinked()
      if (this.pc.connectionState === 'failed') this.onFailed()
    }
    this.pc.oniceconnectionstatechange = () => {
      if (this.closed) return
      const state = this.pc.iceConnectionState
      if (state === 'connected' || state === 'completed') this.markLinked()
      if (state === 'failed') this.onFailed()
    }
  }

  private markLinked() {
    if (this.closed || this.linked || !this.gotRemote) return
    const ice = this.pc.iceConnectionState
    const connection = this.pc.connectionState
    if (connection !== 'connected' && ice !== 'connected' && ice !== 'completed') return
    this.linked = true
    this.onLinked()
  }

  attachMedia(stream: MediaStream, quality: VideoQuality, receiveVideo: boolean) {
    this.quality = quality
    this.localStream = stream
    for (const track of stream.getTracks()) {
      this.pc.addTrack(track, stream)
    }
    if (receiveVideo) this.prepareVideoSend()
    preferH264(this.pc)
  }

  private prepareVideoSend() {
    const video = this.pc.getTransceivers().find((item) => {
      const kind = item.sender.track?.kind ?? item.receiver.track?.kind
      return kind === 'video'
    })
    if (video) {
      video.direction = 'sendrecv'
      this.videoTransceiver = video
    }
  }

  async setCameraTrack(track: MediaStreamTrack | null) {
    if (!this.localStream) return
    this.prepareVideoSend()
    for (const current of this.localStream.getVideoTracks()) {
      this.localStream.removeTrack(current)
      if (current !== track) current.stop()
    }
    if (track) this.localStream.addTrack(track)
    const sender = this.videoTransceiver?.sender ?? this.pc.getSenders().find((item) => item.track?.kind === 'video')
    if (sender) await sender.replaceTrack(track)
    else if (track) this.pc.addTrack(track, this.localStream)
  }

  listenLocalCandidates(writer: (candidate: RTCIceCandidate) => void) {
    this.pc.onicecandidate = (event) => {
      if (event.candidate) writer(event.candidate)
    }
  }

  async offer(iceRestart = false): Promise<{ type: 'offer'; sdp: string }> {
    const offer = await this.pc.createOffer(iceRestart ? { iceRestart: true } : undefined)
    await this.pc.setLocalDescription(offer)
    preferH264(this.pc)
    await limitVideoBitrate(this.pc, this.quality)
    return { type: 'offer', sdp: this.pc.localDescription?.sdp ?? offer.sdp ?? '' }
  }

  async acceptOffer(offer: RTCSessionDescriptionInit): Promise<{ type: 'answer'; sdp: string }> {
    await this.setRemote(offer)
    this.prepareVideoSend()
    preferH264(this.pc)
    const answer = await this.pc.createAnswer()
    await this.pc.setLocalDescription(answer)
    await limitVideoBitrate(this.pc, this.quality)
    return { type: 'answer', sdp: this.pc.localDescription?.sdp ?? answer.sdp ?? '' }
  }

  async setRemote(description: RTCSessionDescriptionInit) {
    const sdp = description.sdp ?? ''
    if (!sdp || sdp === this.lastRemoteSdp) return
    await this.pc.setRemoteDescription(description)
    this.lastRemoteSdp = sdp
    this.remoteReady = true
    const queued = [...this.pending]
    this.pending = []
    for (const candidate of queued) {
      await this.addCandidate(candidate)
    }
  }

  async addCandidate(candidate: RTCIceCandidateInit) {
    if (!candidate.candidate) return
    if (!this.remoteReady) {
      this.pending.push(candidate)
      return
    }
    try {
      await this.pc.addIceCandidate(candidate)
    } catch {
      // A candidate from an earlier ICE generation can arrive after a restart.
    }
  }

  async setMicrophoneMuted(muted: boolean) {
    for (const track of this.localStream?.getAudioTracks() ?? []) {
      track.enabled = !muted
    }
  }

  close() {
    this.closed = true
    this.localStream?.getTracks().forEach((track) => track.stop())
    this.pc.close()
  }
}
