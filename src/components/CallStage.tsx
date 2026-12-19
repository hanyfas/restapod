import type { CallSession } from '../call/CallProvider'
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from 'lucide-react'
import { useEffect, useRef } from 'react'

function StreamMedia({ stream, muted, cover }: { stream: MediaStream | null; muted?: boolean; cover?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const trackKey = stream?.getTracks().map((track) => `${track.id}:${track.readyState}:${track.enabled}`).join(',') ?? ''
  useEffect(() => {
    const node = ref.current
    if (!node) return
    node.srcObject = stream
    if (stream) void node.play().catch(() => undefined)
  }, [stream, trackKey])
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={cover ? 'absolute inset-0 h-full w-full object-cover' : 'absolute h-px w-px opacity-0'}
    />
  )
}

interface CallStageProps {
  session: CallSession
  onHangUp: () => void
  onAnswer: (camera: boolean) => void
  onToggleMic: () => void
  onToggleCamera: () => void
  onDecline: () => void
}

const iconButton = 'grid size-14 place-items-center rounded-full text-white'

export function CallStage({ session, onHangUp, onAnswer, onToggleMic, onToggleCamera, onDecline }: CallStageProps) {
  const showStage = session.phase === 'outgoing' || session.phase === 'connecting' || session.phase === 'active' || session.phase === 'ending'
  const videoCall = session.media === 'video'
  const localVideo = Boolean(session.localStream?.getVideoTracks().some((track) => track.readyState === 'live'))
  return (
    <>
      {session.phase === 'incoming' && (
        <div className="fixed inset-x-0 bottom-0 z-40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4" data-testid="call-banner">
          <div className="mx-auto flex max-w-lg flex-col gap-3 rounded-3xl bg-stone-950 px-4 py-4 text-stone-50 shadow-2xl">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-stone-400">{videoCall ? 'Video call' : 'Audio call'}</p>
              <p className="truncate font-medium">{session.callerName || 'Visitor'}{session.codeId ? ` · ${session.codeId}` : ''}</p>
            </div>
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                className={`${iconButton} bg-red-600`}
                data-testid="call-decline"
                aria-label="Decline"
                onClick={onDecline}
              >
                <PhoneOff size={24} />
              </button>
              {videoCall && (
                <button
                  type="button"
                  className="grid size-14 place-items-center rounded-full bg-stone-100 text-stone-950"
                  data-testid="call-answer-audio"
                  aria-label="Answer without video"
                  onClick={() => onAnswer(false)}
                >
                  <Phone size={24} />
                </button>
              )}
              <button
                type="button"
                className={`${iconButton} bg-emerald-600`}
                data-testid="call-answer"
                aria-label={videoCall ? 'Answer with video' : 'Answer'}
                onClick={() => onAnswer(true)}
              >
                {videoCall ? <Video size={24} /> : <Phone size={24} />}
              </button>
            </div>
          </div>
        </div>
      )}
      {showStage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-stone-950/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-stone-50 sm:p-4" data-testid="call-stage">
          <div className="flex w-full min-w-0 max-w-md flex-col items-center gap-4 sm:gap-5">
            <p data-testid="call-phase" className="text-sm uppercase tracking-[0.2em] text-stone-300">
              {session.info || 'Call'}
            </p>
            <div className="relative aspect-[3/4] max-h-[min(70dvh,640px)] w-full min-w-0 overflow-hidden rounded-[2rem] bg-stone-900">
              {session.remoteStream && <StreamMedia stream={session.remoteStream} cover />}
              {!videoCall && (
                <div className="absolute inset-0 z-10 grid place-items-center bg-stone-900 text-center">
                  <div>
                    <div className="mx-auto mb-3 size-20 rounded-full bg-orange-700/80" />
                    <p className="font-display text-3xl">{session.callerName || 'Visitor'}</p>
                    {session.codeId && <p className="mt-1 text-sm text-stone-300">{session.codeId}</p>}
                  </div>
                </div>
              )}
              {videoCall && localVideo && !session.cameraOff && (
                <div className="absolute right-4 bottom-4 z-10 h-28 w-20">
                  <div className="relative h-full w-full overflow-hidden rounded-2xl border border-white/30">
                    <StreamMedia stream={session.localStream} muted cover />
                  </div>
                </div>
              )}
              {videoCall && session.cameraOff && (
                <p className="absolute bottom-4 left-4 z-10 rounded-full bg-stone-950/70 px-3 py-1 text-xs" data-testid="camera-off">
                  Camera off
                </p>
              )}
            </div>
            {session.micMuted && session.phase !== 'ending' && (
              <p className="text-sm text-orange-200" data-testid="mic-muted">Microphone muted</p>
            )}
            {session.error && session.phase !== 'ending' && (
              <p className="text-sm text-red-300" role="alert">{session.error}</p>
            )}
            {session.phase !== 'ending' && (
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  className={`${iconButton} ${session.micMuted ? 'bg-orange-700' : 'bg-stone-800'}`}
                  data-testid="call-mute"
                  aria-label={session.micMuted ? 'Unmute' : 'Mute'}
                  aria-pressed={session.micMuted}
                  onClick={onToggleMic}
                >
                  {session.micMuted ? <MicOff size={24} /> : <Mic size={24} />}
                </button>
                {videoCall && (
                  <button
                    type="button"
                    className={`${iconButton} ${session.cameraOff ? 'bg-orange-700' : 'bg-stone-800'}`}
                    data-testid="call-camera"
                    aria-label={session.cameraOff ? 'Add video' : 'Stop video'}
                    aria-pressed={session.cameraOff}
                    onClick={onToggleCamera}
                  >
                    {session.cameraOff ? <VideoOff size={24} /> : <Video size={24} />}
                  </button>
                )}
                <button
                  type="button"
                  className={`${iconButton} bg-red-600`}
                  data-testid="call-hangup"
                  aria-label="Hang up"
                  onClick={onHangUp}
                >
                  <PhoneOff size={24} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {session.phase === 'idle' && session.error && (
        <div role="alert" data-testid="call-error" className="fixed inset-x-3 top-4 z-40 mx-auto max-w-md rounded-2xl bg-red-700 px-4 py-3 text-sm text-white sm:inset-x-0">
          {session.error}
        </div>
      )}
    </>
  )
}
