let context: AudioContext | null = null
let generation = 0
let timer = 0

function audioContext() {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  context ??= new Ctx()
  return context
}

export function unlockRing() {
  const audio = audioContext()
  if (audio?.state === 'suspended') void audio.resume()
}

function beep(audio: AudioContext, when: number, duration: number, frequency: number) {
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = 'sine'
  osc.frequency.value = frequency
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.exponentialRampToValueAtTime(0.07, when + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration)
  osc.connect(gain)
  gain.connect(audio.destination)
  osc.start(when)
  osc.stop(when + duration + 0.05)
}

export function startRing(kind: 'incoming' | 'outgoing') {
  stopRing()
  const audio = audioContext()
  if (!audio) return
  void audio.resume()
  const gen = ++generation
  const loop = () => {
    if (gen !== generation || !context) return
    const now = audio.currentTime
    if (kind === 'incoming') {
      beep(audio, now, 0.16, 440)
      beep(audio, now, 0.16, 480)
      beep(audio, now + 0.22, 0.16, 440)
      beep(audio, now + 0.22, 0.16, 480)
      timer = window.setTimeout(loop, 2000)
      return
    }
    beep(audio, now, 1, 440)
    beep(audio, now, 1, 480)
    timer = window.setTimeout(loop, 3000)
  }
  loop()
}

export function stopRing() {
  generation += 1
  window.clearTimeout(timer)
}
