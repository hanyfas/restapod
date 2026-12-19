import { httpsCallable } from 'firebase/functions'
import { createLocalTracks, Room, RoomEvent, VideoPresets, type LocalTrack, type RemoteTrack } from 'livekit-client'
import { functions } from './firebase'
import type { VideoQuality } from './types'

function videoPreset(quality: VideoQuality) {
  return quality === 'high' ? VideoPresets.h720 : VideoPresets.h540
}

const requestToken = httpsCallable<{ callId: string }, { url: string; token: string }>(functions, 'livekitToken')

export class MediaCall {
  readonly room = new Room({ adaptiveStream: true, dynacast: true })
  localStream: MediaStream | null = null
  private quality: VideoQuality = 'standard'
  private micMuted = false
  private localTracks: LocalTrack[] = []
  private remoteTracks = new Map<string, MediaStreamTrack>()
  private closed = false
  private readonly onRemote: (stream: MediaStream) => void
  private readonly onLeft: () => void

  constructor(onRemote: (stream: MediaStream) => void, onLeft: () => void) {
    this.onRemote = onRemote
    this.onLeft = onLeft
    this.room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      this.remoteTracks.set(track.sid ?? track.mediaStreamTrack.id, track.mediaStreamTrack)
      this.emitRemote()
    })
    this.room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
      this.remoteTracks.delete(track.sid ?? track.mediaStreamTrack.id)
      this.emitRemote()
    })
    this.room.on(RoomEvent.ParticipantDisconnected, () => {
      if (!this.closed && this.room.remoteParticipants.size === 0) this.onLeft()
    })
    this.room.on(RoomEvent.Disconnected, () => {
      if (!this.closed) this.onLeft()
    })
  }

  private emitRemote() {
    if (this.closed) return
    this.onRemote(new MediaStream([...this.remoteTracks.values()]))
  }

  async openMedia(video: boolean, quality: VideoQuality = 'standard'): Promise<MediaStream> {
    this.quality = quality
    this.localTracks = await createLocalTracks({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: video ? { facingMode: 'user', resolution: videoPreset(quality).resolution } : false,
    })
    this.localStream = new MediaStream(this.localTracks.map((track) => track.mediaStreamTrack))
    return this.localStream
  }

  async join(callId: string) {
    const { data } = await requestToken({ callId })
    if (this.closed) return
    await this.room.connect(data.url, data.token)
    if (this.closed) {
      await this.room.disconnect()
      return
    }
    const preset = videoPreset(this.quality)
    for (const track of this.localTracks) {
      await this.room.localParticipant.publishTrack(
        track,
        track.kind === 'video'
          ? { videoCodec: 'h264', backupCodec: { codec: 'vp8' }, videoEncoding: preset.encoding, simulcast: true }
          : undefined,
      )
    }
    await this.room.startAudio().catch(() => undefined)
    if (this.micMuted) await this.setMicrophoneMuted(true)
  }

  async setMicrophoneMuted(muted: boolean) {
    this.micMuted = muted
    for (const track of this.localTracks) {
      if (track.kind !== 'audio') continue
      if (muted) await track.mute()
      else await track.unmute()
    }
  }

  close() {
    this.closed = true
    this.localTracks.forEach((track) => track.stop())
    void this.room.disconnect()
  }
}
