import { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Scissors, Square, X } from 'lucide-react'
import { MAX_CUSTOM_SOUND_SECONDS } from '@shared/constants'
import type { PickedAudioFile } from '@shared/types'
import {
  decodeBase64Audio,
  extractWaveformPeaks,
  sliceAndEncodeWavBase64
} from '../utils/audioTrimmer'

interface AudioTrimmerModalProps {
  pickedFile: PickedAudioFile
  volume: number
  onCancel: () => void
  onSave: (payload: { name: string; durationSeconds: number; wavBase64: string }) => Promise<void>
}

function formatTime(sec: number): string {
  const safe = Math.max(0, sec)
  const m = Math.floor(safe / 60)
  const s = Math.floor(safe % 60)
  const tenths = Math.floor((safe - Math.floor(safe)) * 10)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`
}

export function AudioTrimmerModal({
  pickedFile,
  volume,
  onCancel,
  onSave
}: AudioTrimmerModalProps) {
  const [name, setName] = useState(pickedFile.name)
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null)
  const [decodeError, setDecodeError] = useState<string | null>(null)
  const [startSec, setStartSec] = useState(0)
  const [clipLengthSec, setClipLengthSec] = useState(MAX_CUSTOM_SOUND_SECONDS)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const ctxRef = useRef<AudioContext | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)

  const stopPreview = (): void => {
    try {
      sourceRef.current?.stop()
    } catch {
      // Already stopped
    }
    sourceRef.current = null
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {})
      ctxRef.current = null
    }
    setIsPlaying(false)
  }

  useEffect(() => {
    let mounted = true
    setDecodeError(null)
    void decodeBase64Audio(pickedFile.base64Data)
      .then((buf) => {
        if (!mounted) return
        setAudioBuffer(buf)
        setStartSec(0)
        setClipLengthSec(Math.min(MAX_CUSTOM_SOUND_SECONDS, Math.max(1, Math.floor(buf.duration))))
      })
      .catch(() => {
        if (!mounted) return
        setDecodeError('Không thể giải mã file âm thanh này. Hãy thử file .mp3 hoặc .wav khác.')
      })

    return () => {
      mounted = false
      stopPreview()
    }
  }, [pickedFile])

  const peaks = useMemo(
    () => (audioBuffer ? extractWaveformPeaks(audioBuffer, 72) : []),
    [audioBuffer]
  )

  const totalDuration = audioBuffer?.duration ?? 0
  const maxClip = Math.min(MAX_CUSTOM_SOUND_SECONDS, Math.max(1, totalDuration))
  const effectiveClip = Math.min(clipLengthSec, maxClip, Math.max(0.5, totalDuration - startSec))
  const endSec = Math.min(totalDuration, startSec + effectiveClip)
  const maxStart = Math.max(0, totalDuration - Math.min(1, totalDuration))

  function handleStartChange(nextStart: number): void {
    stopPreview()
    const clamped = Math.max(0, Math.min(nextStart, maxStart))
    setStartSec(clamped)
    if (clamped + clipLengthSec > totalDuration) {
      setClipLengthSec(Math.max(1, Math.min(MAX_CUSTOM_SOUND_SECONDS, totalDuration - clamped)))
    }
  }

  function handleLengthChange(nextLen: number): void {
    stopPreview()
    const maxAllowed = Math.min(MAX_CUSTOM_SOUND_SECONDS, Math.max(1, totalDuration - startSec))
    setClipLengthSec(Math.max(1, Math.min(nextLen, maxAllowed)))
  }

  function handleTogglePreview(): void {
    if (isPlaying) {
      stopPreview()
      return
    }
    if (!audioBuffer) return

    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctor()
      const src = ctx.createBufferSource()
      const gain = ctx.createGain()
      src.buffer = audioBuffer
      gain.gain.value = Math.max(0.1, Math.min(1, volume))
      src.connect(gain)
      gain.connect(ctx.destination)
      src.onended = () => {
        stopPreview()
      }
      ctxRef.current = ctx
      sourceRef.current = src
      setIsPlaying(true)
      src.start(0, startSec, Math.max(0.5, endSec - startSec))
    } catch {
      stopPreview()
    }
  }

  async function handleSaveClip(): Promise<void> {
    if (!audioBuffer || isSaving) return
    stopPreview()
    setIsSaving(true)
    try {
      const { wavBase64, durationSeconds } = sliceAndEncodeWavBase64(audioBuffer, startSec, endSec)
      await onSave({
        name: name.trim() || 'Nhạc báo nghỉ',
        durationSeconds,
        wavBase64
      })
    } finally {
      setIsSaving(false)
    }
  }

  const startPercent = totalDuration > 0 ? (startSec / totalDuration) * 100 : 0
  const widthPercent = totalDuration > 0 ? ((endSec - startSec) / totalDuration) * 100 : 100

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cắt đoạn nhạc báo nghỉ tối đa 30 giây"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5 backdrop-blur-xs"
    >
      <div className="flex w-full max-w-xl flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6 text-[var(--er-on-surface)] shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scissors className="h-5 w-5 text-[var(--er-primary)]" />
            <h3 className="font-headline text-lg font-extrabold">Cắt đoạn nhạc báo nghỉ (tối đa 30s)</h3>
          </div>
          <button
            type="button"
            aria-label="Đóng trình cắt nhạc"
            onClick={() => {
              stopPreview()
              onCancel()
            }}
            className="rounded-xl p-1.5 text-[var(--er-on-surface-variant)] hover:bg-[var(--er-surface-container)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Name input */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="trim-sound-name" className="text-xs font-semibold text-[var(--er-on-surface-variant)]">
            Tên hiển thị của đoạn nhạc
          </label>
          <input
            id="trim-sound-name"
            type="text"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-xl border border-[var(--er-outline-variant)] bg-[var(--er-surface)] px-3.5 py-2 text-sm font-medium text-[var(--er-on-surface)] focus:border-[var(--er-primary)] focus:outline-none"
          />
        </div>

        {decodeError ? (
          <div className="rounded-2xl bg-[var(--er-error-container)] px-4 py-3 text-sm text-[var(--er-on-error-container)]">
            {decodeError}
          </div>
        ) : !audioBuffer ? (
          <div className="flex h-28 items-center justify-center rounded-2xl bg-[var(--er-surface)] text-sm text-[var(--er-on-surface-variant)]">
            Đang phân tích dạng sóng âm thanh...
          </div>
        ) : (
          <>
            {/* Interactive Waveform Preview */}
            <div className="relative flex h-24 w-full items-center gap-[2px] overflow-hidden rounded-2xl border border-[var(--er-outline-variant)] bg-[var(--er-surface)] px-2 py-3">
              {/* Highlighted selected window */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 border-x-2 border-[var(--er-primary)] bg-[var(--er-primary)]/18"
                style={{ left: `${startPercent}%`, width: `${Math.max(2, widthPercent)}%` }}
              />
              {peaks.map((peak, idx) => {
                const posPct = (idx / peaks.length) * 100
                const inside = posPct >= startPercent && posPct <= startPercent + widthPercent
                return (
                  <div
                    key={idx}
                    className={`relative z-10 flex-1 rounded-full transition-colors ${
                      inside ? 'bg-[var(--er-primary)]' : 'bg-[var(--er-outline-variant)]/70'
                    }`}
                    style={{ height: `${Math.round(peak * 100)}%` }}
                  />
                )
              })}
            </div>

            <div className="flex items-center justify-between text-xs font-medium text-[var(--er-on-surface-variant)]">
              <span>
                Đoạn cắt:{' '}
                <strong className="font-mono-timer text-[var(--er-primary)]">
                  {formatTime(startSec)} → {formatTime(endSec)}
                </strong>
              </span>
              <span>
                Độ dài:{' '}
                <strong className="font-mono-timer text-[var(--er-on-surface)]">
                  {(endSec - startSec).toFixed(1)}s
                </strong>{' '}
                / tổng {formatTime(totalDuration)}
              </span>
            </div>

            {/* Sliders for Start & Clip Duration */}
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label htmlFor="trim-start" className="text-xs font-semibold">
                  Điểm bắt đầu ({formatTime(startSec)})
                </label>
                <input
                  id="trim-start"
                  type="range"
                  min={0}
                  max={Math.max(0, Math.floor(maxStart * 10) / 10)}
                  step={0.5}
                  value={startSec}
                  disabled={totalDuration <= MAX_CUSTOM_SOUND_SECONDS && maxStart <= 0}
                  onChange={(e) => handleStartChange(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[var(--er-primary)]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="trim-duration" className="text-xs font-semibold">
                  Thời lượng cắt ({effectiveClip.toFixed(1)}s, tối đa 30s)
                </label>
                <input
                  id="trim-duration"
                  type="range"
                  min={1}
                  max={Math.max(1, Math.min(MAX_CUSTOM_SOUND_SECONDS, totalDuration - startSec))}
                  step={0.5}
                  value={effectiveClip}
                  onChange={(e) => handleLengthChange(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[var(--er-primary)]"
                />
              </div>
            </div>
          </>
        )}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={!audioBuffer}
            onClick={handleTogglePreview}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--er-secondary-container)] px-4 py-2 text-xs font-semibold text-[var(--er-on-secondary-container)] disabled:opacity-45"
          >
            {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Dừng nghe' : 'Nghe thử đoạn cắt'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopPreview()
                onCancel()
              }}
              className="rounded-full bg-[var(--er-surface-container)] px-4 py-2 text-xs font-semibold text-[var(--er-on-surface)] hover:bg-[var(--er-surface-high)]"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={!audioBuffer || isSaving}
              onClick={() => void handleSaveClip()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--er-primary)] px-5 py-2 text-xs font-bold text-[var(--er-on-primary)] transition-opacity hover:opacity-92 disabled:opacity-45"
            >
              <Scissors className="h-3.5 w-3.5" />
              <span>{isSaving ? 'Đang lưu...' : 'Cắt & Lưu nhạc'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
