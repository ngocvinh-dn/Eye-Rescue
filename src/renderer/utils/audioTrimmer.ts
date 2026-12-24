import { MAX_CUSTOM_SOUND_SECONDS } from '@shared/constants'

export async function decodeBase64Audio(base64Data: string): Promise<AudioBuffer> {
  const binary = atob(base64Data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }

  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new Ctor()
  try {
    return await ctx.decodeAudioData(bytes.buffer.slice(0))
  } finally {
    void ctx.close().catch(() => {})
  }
}

export function extractWaveformPeaks(buffer: AudioBuffer, bars = 72): number[] {
  const channel = buffer.getChannelData(0)
  const blockSize = Math.max(1, Math.floor(channel.length / bars))
  const peaks: number[] = []
  let maxPeak = 0.001

  for (let i = 0; i < bars; i++) {
    const start = i * blockSize
    const end = Math.min(channel.length, start + blockSize)
    let peak = 0
    for (let j = start; j < end; j += Math.max(1, Math.floor((end - start) / 64))) {
      const abs = Math.abs(channel[j])
      if (abs > peak) peak = abs
    }
    peaks.push(peak)
    if (peak > maxPeak) maxPeak = peak
  }

  return peaks.map((p) => Math.max(0.12, p / maxPeak))
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000
  const chunks: string[] = []
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)))
  }
  return btoa(chunks.join(''))
}

/**
 * Slices [startSec, endSec] (max 30s) from a decoded AudioBuffer, mixes down to crisp 22050 Hz
 * mono 16-bit PCM WAV with gentle fade-in/fade-out, and encodes to base64 offline.
 */
export function sliceAndEncodeWavBase64(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number
): { wavBase64: string; durationSeconds: number } {
  const safeStart = Math.max(0, Math.min(startSec, buffer.duration))
  const clampedEnd = Math.min(
    buffer.duration,
    Math.max(safeStart + 0.5, Math.min(endSec, safeStart + MAX_CUSTOM_SOUND_SECONDS))
  )
  const durationSeconds = Math.max(0.5, clampedEnd - safeStart)

  const targetSampleRate = 22050
  const totalSamples = Math.max(1, Math.floor(durationSeconds * targetSampleRate))
  const numChannels = buffer.numberOfChannels
  const channels = Array.from({ length: numChannels }, (_, idx) => buffer.getChannelData(idx))

  const srcRate = buffer.sampleRate
  const startOffsetSamples = safeStart * srcRate
  const ratio = srcRate / targetSampleRate

  const fadeInSamples = Math.min(Math.floor(totalSamples * 0.2), Math.floor(0.15 * targetSampleRate))
  const fadeOutSamples = Math.min(Math.floor(totalSamples * 0.25), Math.floor(0.45 * targetSampleRate))

  const dataByteLength = totalSamples * 2
  const out = new ArrayBuffer(44 + dataByteLength)
  const view = new DataView(out)

  const writeStr = (offset: number, s: string): void => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataByteLength, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM chunk size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, targetSampleRate, true)
  view.setUint32(28, targetSampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  writeStr(36, 'data')
  view.setUint32(40, dataByteLength, true)

  for (let i = 0; i < totalSamples; i++) {
    const srcPos = startOffsetSamples + i * ratio
    const idx0 = Math.min(buffer.length - 1, Math.floor(srcPos))
    const idx1 = Math.min(buffer.length - 1, idx0 + 1)
    const frac = srcPos - idx0

    let sample = 0
    for (let ch = 0; ch < numChannels; ch++) {
      const s0 = channels[ch][idx0]
      const s1 = channels[ch][idx1]
      sample += s0 + (s1 - s0) * frac
    }
    sample /= numChannels

    // Smooth fade-in and fade-out
    if (fadeInSamples > 0 && i < fadeInSamples) {
      sample *= i / fadeInSamples
    }
    if (fadeOutSamples > 0 && i >= totalSamples - fadeOutSamples) {
      sample *= (totalSamples - 1 - i) / fadeOutSamples
    }

    const clamped = Math.max(-1, Math.min(1, sample))
    const int16 = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff)
    view.setInt16(44 + i * 2, int16, true)
  }

  return {
    wavBase64: uint8ToBase64(new Uint8Array(out)),
    durationSeconds
  }
}
