let audioContext: AudioContext | null = null
let intervalId: number | null = null

function beep() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return
  audioContext = audioContext ?? new AudioCtx()
  const oscillator = audioContext.createOscillator()
  const gain = audioContext.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.value = 880
  gain.gain.setValueAtTime(0.0001, audioContext.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.16, audioContext.currentTime + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.35)
  oscillator.connect(gain)
  gain.connect(audioContext.destination)
  oscillator.start()
  oscillator.stop(audioContext.currentTime + 0.38)
}

export function playAlarmSound() {
  try {
    stopAlarmSound()
    beep()
    intervalId = window.setInterval(beep, 1200)
    return true
  } catch {
    return false
  }
}

export function stopAlarmSound() {
  if (intervalId !== null) {
    window.clearInterval(intervalId)
    intervalId = null
  }
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext
  }
}
