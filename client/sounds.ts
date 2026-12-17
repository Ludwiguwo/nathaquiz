import { useEffect } from 'react'
import type { Snapshot } from '../shared/types'

let context: AudioContext | undefined
function chime(notes: number[]) {
  const audio = context
  if (!audio) return
  notes.forEach((frequency, i) => {
    const start = audio.currentTime + i * 0.11
    const osc = audio.createOscillator(),
      vol = audio.createGain()
    osc.frequency.value = frequency
    osc.type = 'sine'
    vol.gain.setValueAtTime(0, start)
    vol.gain.linearRampToValueAtTime(0.08, start + 0.012)
    vol.gain.exponentialRampToValueAtTime(0.0001, start + 0.42)
    osc.connect(vol).connect(audio.destination)
    osc.start(start)
    osc.stop(start + 0.45)
  })
}
export function toggleEffects(enabled: boolean) {
  if (!enabled) return
  context ??= new AudioContext()
  void context.resume()
  chime([523, 784])
}
export function useCues({ phase, result }: Snapshot, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    if (phase === 'won') chime([523, 659, 784, 1047, 784, 1047, 1319])
    if (phase === 'claim') chime([884, 740, 884])
    if (phase === 'answer') chime([392, 523])
    if (phase === 'steal') chime([740, 988])
    if (phase === 'reveal')
      chime(result === 'right' || result === 'stealRight' ? [523, 659, 784] : [392, 330])
  }, [phase, result, enabled])
}
