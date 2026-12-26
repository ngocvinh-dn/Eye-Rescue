export type SoundCue =
  | 'break-start'
  | 'look-away-done'
  | 'exercise-switch'
  | 'exercise-reverse'
  | 'break-complete'

let sharedAudioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new Ctor()
  }
  if (sharedAudioContext.state === 'suspended') {
    void sharedAudioContext.resume().catch(() => {})
  }
  return sharedAudioContext
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'sine'
): void {
  const now = ctx.currentTime + startOffsetSec
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freq, now)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), now + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + durationSec + 0.02)
}

/**
 * Plays gentle offline synthesized eye-rest audio cues via Web Audio API.
 * Silently ignores playback errors when audio hardware is unavailable.
 */
export function playSoundCue(cue: SoundCue, enabled: boolean, volume: number): void {
  if (!enabled || volume <= 0) return

  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const v = Math.min(1, Math.max(0, volume)) * 0.24

    if (cue === 'break-start') {
      playTone(ctx, 523.25, 0, 0.32, v, 'sine')
      playTone(ctx, 659.25, 0.14, 0.45, v * 0.9, 'triangle')
      return
    }

    if (cue === 'look-away-done') {
      playTone(ctx, 880, 0, 0.55, v * 0.85, 'sine')
      playTone(ctx, 1318.5, 0.02, 0.35, v * 0.25, 'sine')
      return
    }

    if (cue === 'exercise-switch') {
      // Crisp 2-note rising marimba chime signaling the next eye exercise in Step 2
      playTone(ctx, 587.33, 0, 0.16, v * 0.78, 'sine')
      playTone(ctx, 880, 0.08, 0.25, v * 0.88, 'triangle')
      return
    }

    if (cue === 'exercise-reverse') {
      // Soft descending 2-tone flip cue when an exercise reverses direction
      playTone(ctx, 783.99, 0, 0.11, v * 0.6, 'sine')
      playTone(ctx, 659.25, 0.055, 0.16, v * 0.56, 'sine')
      return
    }

    // break-complete: gentle 3-note uplifting chime
    playTone(ctx, 523.25, 0, 0.28, v * 0.85, 'sine')
    playTone(ctx, 659.25, 0.11, 0.32, v * 0.9, 'sine')
    playTone(ctx, 783.99, 0.22, 0.55, v, 'triangle')
  } catch {
    // Non-fatal: audio failure must never disrupt break timer or animations.
  }
}
