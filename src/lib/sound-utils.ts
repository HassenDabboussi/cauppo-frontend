let audioCtx: AudioContext | null = null
let lastChimeTime = 0
const DEBOUNCE_MS = 1000
const KITCHEN_ALERTS_MUTED_STORAGE_KEY = 'cauppo:kitchen-sound-muted'

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    try {
      audioCtx = new (
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      )()
    } catch {
      return null
    }
  }
  return audioCtx
}

function isMuted(): boolean {
  try {
    return localStorage.getItem(KITCHEN_ALERTS_MUTED_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function shouldPlay(): boolean {
  if (isMuted()) return false
  if (typeof document !== 'undefined' && document.hidden) return false
  return true
}

export function shouldShowKitchenAlertFlash(): boolean {
  if (isMuted()) return false
  if (typeof document !== 'undefined' && document.hidden) return false
  return true
}

function canDebounce(): boolean {
  const now = Date.now()
  if (now - lastChimeTime < DEBOUNCE_MS) return false
  lastChimeTime = now
  return true
}

function playTone(frequency: number, duration: number, type: OscillatorType = 'sine', delay = 0) {
  const ctx = getAudioContext()
  if (!ctx) return

  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(frequency, t)

  gain.gain.setValueAtTime(0.3, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(t)
  osc.stop(t + duration)
}

export function playNewOrderChime() {
  if (!shouldPlay() || !canDebounce()) return
  playTone(523, 0.15, 'sine', 0)
  playTone(659, 0.15, 'sine', 0.15)
}

export function playSuccessChime() {
  if (!shouldPlay() || !canDebounce()) return
  playTone(784, 0.2, 'sine', 0)
}

export function setKitchenAlertsMuted(muted: boolean) {
  try {
    localStorage.setItem(KITCHEN_ALERTS_MUTED_STORAGE_KEY, String(muted))
  } catch {
    // ignore
  }
}

export function getKitchenAlertsMuted(): boolean {
  try {
    return localStorage.getItem(KITCHEN_ALERTS_MUTED_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export const setSoundMuted = setKitchenAlertsMuted
export const getSoundMuted = getKitchenAlertsMuted
