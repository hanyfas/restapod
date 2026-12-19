let context: AudioContext | null = null
let callBuffer: AudioBuffer | null = null
let messageBuffer: AudioBuffer | null = null
let callSource: AudioBufferSourceNode | null = null
let loadPromise: Promise<void> | null = null
let ringing = false

function audioContext() {
  const Ctx = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  context ??= new Ctx()
  return context
}

function loadSounds() {
  const ctx = audioContext()
  if (!ctx) return Promise.resolve()
  loadPromise ??= Promise.all([
    fetch('/sounds/call-ring.wav').then((response) => response.arrayBuffer()),
    fetch('/sounds/message.wav').then((response) => response.arrayBuffer()),
  ]).then(async ([callData, messageData]) => {
    callBuffer = await ctx.decodeAudioData(callData.slice(0))
    messageBuffer = await ctx.decodeAudioData(messageData.slice(0))
  }).catch(() => {
    loadPromise = null
  })
  return loadPromise
}

function playCall() {
  const ctx = audioContext()
  if (!ringing || !ctx || !callBuffer || callSource) return
  const start = () => {
    if (!ringing || callSource || !callBuffer || ctx.state !== 'running') return
    const source = ctx.createBufferSource()
    source.buffer = callBuffer
    source.loop = true
    source.connect(ctx.destination)
    source.start()
    callSource = source
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().then(start).catch(() => undefined)
    return
  }
  start()
}

export function unlockRing() {
  const ctx = audioContext()
  if (ctx?.state === 'suspended') void ctx.resume().catch(() => undefined)
  void loadSounds().then(() => {
    if (ringing) playCall()
  })
}

export function startRing(_kind: 'incoming' | 'outgoing') {
  ringing = true
  void loadSounds().then(() => {
    if (ringing) playCall()
  })
}

export function stopRing() {
  ringing = false
  if (!callSource) return
  try {
    callSource.stop()
  } catch {
    // The source may already have stopped.
  }
  callSource.disconnect()
  callSource = null
}

export function playMessageSound() {
  void loadSounds().then(() => {
    const ctx = audioContext()
    if (!ctx || !messageBuffer) return
    const start = () => {
      if (!messageBuffer || ctx.state !== 'running') return
      const source = ctx.createBufferSource()
      source.buffer = messageBuffer
      source.connect(ctx.destination)
      source.start()
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().then(start).catch(() => undefined)
      return
    }
    start()
  })
}
