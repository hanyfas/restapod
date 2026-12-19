import type { CallSession } from '../call/CallProvider'
import { useEffect, useRef } from 'react'

function StreamMedia({ stream, muted, cover }: { stream: MediaStream | null; muted?: boolean; cover?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const trackKey = stream?.getTracks().map((track) => track.id).join(',') ?? ''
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
  onAnswer: () => void
  onDecline: () => void
}

export function CallStage({ session, onHangUp, onAnswer, onDecline }: CallStageProps) {
  const showStage = session.phase === 'outgoing' || session.phase === 'connecting' || session.phase === 'active' || session.phase === 'ending'
  const videoCall = session.media === 'video'
  return (
    <>
      {session.phase === 'incoming' && (
        <div className="fixed inset-x-0 bottom-0 z-40 p-4" data-testid="call-banner">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3 rounded-3xl bg-stone-950 px-4 py-4 text-stone-50 shadow-2xl">
            <div>
              <p className="text-xs uppercase tracking-wide text-stone-400">{videoCall ? 'Video call' : 'Audio call'}</p>
              <p className="font-medium">{session.callerName || 'Visitor'}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="rounded-full bg-stone-800 px-4 py-2" data-testid="call-decline" onClick={onDecline}>
                Decline
              </button>
              <button type="button" className="rounded-full bg-emerald-600 px-4 py-2" data-testid="call-answer" onClick={onAnswer}>
                Answer
              </button>
            </div>
          </div>
        </div>
      )}
      {showStage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-stone-950/95 p-4 text-stone-50" data-testid="call-stage">
          <div className="flex w-full min-w-0 max-w-md flex-col items-center gap-5">
            <p data-testid="call-phase" className="text-sm uppercase tracking-[0.2em] text-stone-300">
              {session.info || 'Call'}
            </p>
            <div className="relative aspect-[3/4] w-full min-w-0 overflow-hidden rounded-[2rem] bg-stone-900">
              {session.remoteStream && <StreamMedia stream={session.remoteStream} cover />}
              {!videoCall && (
                <div className="absolute inset-0 z-10 grid place-items-center bg-stone-900 text-center">
                  <div>
                    <div className="mx-auto mb-3 size-20 rounded-full bg-orange-700/80" />
                    <p className="font-display text-3xl">{session.callerName || 'Visitor'}</p>
                  </div>
                </div>
              )}
              {videoCall && session.localStream && (
                <div className="absolute right-4 bottom-4 z-10 h-28 w-20">
                  <div className="relative h-full w-full overflow-hidden rounded-2xl border border-white/30">
                    <StreamMedia stream={session.localStream} muted cover />
                  </div>
                </div>
              )}
            </div>
            {session.phase !== 'ending' && (
              <button type="button" className="rounded-full bg-red-600 px-6 py-3" data-testid="call-hangup" onClick={onHangUp}>
                Hang up
              </button>
            )}
          </div>
        </div>
      )}
      {session.phase === 'idle' && session.error && (
        <div role="alert" data-testid="call-error" className="fixed inset-x-0 top-4 z-40 mx-auto max-w-md rounded-2xl bg-red-700 px-4 py-3 text-sm text-white">
          {session.error}
        </div>
      )}
    </>
  )
}
