import { useEffect, useRef, useState } from 'react'

const MAX_SECONDS = 120

function pickMimeType() {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
  return types.find((type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) ?? ''
}

function extensionFor(type: string) {
  if (type.includes('mp4')) return 'm4a'
  if (type.includes('ogg')) return 'ogg'
  return 'webm'
}

export function VoiceRecorder({ onChange }: { onChange: (file: File | null) => void }) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number>(0)
  const previewRef = useRef('')

  useEffect(() => {
    return () => {
      window.clearInterval(timerRef.current)
      recorderRef.current?.state === 'recording' && recorderRef.current.stop()
      streamRef.current?.getTracks().forEach((track) => track.stop())
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    }
  }, [])

  function clearPreview() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = ''
    setPreview('')
    onChange(null)
  }

  async function start() {
    setError('')
    clearPreview()
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('This browser cannot record a voice message.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = pickMimeType()
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        const type = recorder.mimeType || mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type })
        if (blob.size === 0) {
          setError('The recording was empty. Try again.')
          return
        }
        const file = new File([blob], `voice.${extensionFor(type)}`, { type })
        const url = URL.createObjectURL(blob)
        previewRef.current = url
        setPreview(url)
        onChange(file)
      }
      recorderRef.current = recorder
      recorder.start()
      setRecording(true)
      setSeconds(0)
      timerRef.current = window.setInterval(() => {
        setSeconds((value) => {
          if (value + 1 >= MAX_SECONDS) {
            stop()
            return MAX_SECONDS
          }
          return value + 1
        })
      }, 1000)
    } catch {
      setError('Allow the microphone to record a voice message.')
    }
  }

  function stop() {
    window.clearInterval(timerRef.current)
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    setRecording(false)
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        {recording ? (
          <button type="button" className="rounded-full bg-red-700 px-4 py-2 text-white" data-testid="voice-stop" onClick={stop}>
            Stop · {seconds}s
          </button>
        ) : (
          <button type="button" className="rounded-full bg-orange-700 px-4 py-2 text-white" data-testid="voice-record" onClick={() => void start()}>
            {preview ? 'Record again' : 'Record'}
          </button>
        )}
        <span className="text-sm text-stone-600">{recording ? 'Recording…' : preview ? 'Ready to send' : 'Up to 2 minutes'}</span>
      </div>
      {preview && <audio src={preview} controls className="mt-3 w-full" data-testid="voice-preview" />}
      {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
    </div>
  )
}
