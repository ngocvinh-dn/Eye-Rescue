import { useEffect, useRef, useState } from 'react'
import { AlarmClock, Play, Volume2, VolumeX, X } from 'lucide-react'
import { MAX_CUSTOM_SOUND_SECONDS } from '@shared/constants'
import { THEMES } from '@shared/themes'
import type { AppSettings, ThemeId, TimerSnapshot } from '@shared/types'
import { playSoundCue } from '../utils/audioSynth'

interface PreBreakToastPageProps {
  timer: TimerSnapshot | null
  settings: AppSettings | null
  themeId: ThemeId
}

export function PreBreakToastPage({ timer, settings, themeId }: PreBreakToastPageProps) {
  const [mutedLocally, setMutedLocally] = useState(false)
  const [isPlayingCustom, setIsPlayingCustom] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const stopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const playedPromptKeyRef = useRef<string>('')

  const palette = THEMES[themeId]
  const prompt = timer?.prompt ?? null

  const stopAudio = (): void => {
    if (stopTimeoutRef.current) {
      clearTimeout(stopTimeoutRef.current)
      stopTimeoutRef.current = null
    }
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
    setIsPlayingCustom(false)
  }

  useEffect(() => {
    document.body.classList.add('er-transparent')
    return () => {
      document.body.classList.remove('er-transparent')
      stopAudio()
    }
  }, [])

  // Play custom uploaded clip (or default chime) once when a new prompt appears.
  useEffect(() => {
    if (!prompt || !prompt.soundEnabled || mutedLocally) {
      stopAudio()
      return
    }

    const promptKey = `${prompt.startedAt}:${prompt.soundId ?? 'default'}`
    if (playedPromptKeyRef.current === promptKey) return
    playedPromptKeyRef.current = promptKey

    if (!prompt.soundId) {
      playSoundCue('break-start', true, prompt.soundVolume)
      return
    }

    let cancelled = false
    void window.eyeRescue.readCustomSoundDataUrl(prompt.soundId).then((res) => {
      if (cancelled) return
      if (!res.ok) {
        playSoundCue('break-start', true, prompt.soundVolume)
        return
      }

      try {
        const audio = new Audio(res.data)
        audio.volume = Math.max(0, Math.min(1, prompt.soundVolume))
        audio.onended = () => stopAudio()
        audioRef.current = audio
        setIsPlayingCustom(true)
        void audio.play().catch(() => {
          stopAudio()
          playSoundCue('break-start', true, prompt.soundVolume)
        })
        stopTimeoutRef.current = setTimeout(() => {
          stopAudio()
        }, MAX_CUSTOM_SOUND_SECONDS * 1000)
      } catch {
        stopAudio()
      }
    })

    return () => {
      cancelled = true
    }
  }, [prompt, mutedLocally])

  const quote = prompt?.quote ?? 'Nghỉ ngơi đi !!!'
  const isStrict = Boolean(prompt?.strictMode)
  const countdown = prompt?.countdownSeconds ?? timer?.preBreakSecondsLeft
  const snoozeMinutes = prompt?.snoozeMinutes ?? settings?.snoozeMinutes ?? 5

  function handleStart(): void {
    stopAudio()
    void window.eyeRescue.acceptPromptBreak()
  }

  function handleSnooze(): void {
    stopAudio()
    void window.eyeRescue.snoozeTimer(snoozeMinutes)
  }

  function handleDismiss(): void {
    stopAudio()
    void window.eyeRescue.dismissPrompt()
  }

  function handleToggleMute(): void {
    if (!mutedLocally) {
      stopAudio()
      setMutedLocally(true)
    } else {
      setMutedLocally(false)
    }
  }

  return (
    <div className="flex h-full w-full items-end justify-end p-2.5">
      <div
        role="dialog"
        aria-label="Thông báo nghỉ mắt Eye Rescue"
        className="animate-er-toast-in flex w-full flex-col overflow-hidden rounded-3xl shadow-[0_18px_42px_rgba(0,0,0,0.42)]"
        style={{
          backgroundColor: palette.overlayCardBg,
          border: `1px solid ${palette.overlayCardBorder}`,
          color: '#EDF4F2'
        }}
      >
        {/* Live-chat / CSKH style header */}
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ borderBottom: `1px solid ${palette.overlayCardBorder}` }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: `${palette.eyeIrisOuter}38`, border: `1px solid ${palette.eyeAccent}55` }}
            >
              <svg width="24" height="17" viewBox="0 0 36 26" fill="none" aria-hidden="true">
                <path
                  d="M3 13C7 5.5 13 3 18 3C23 3 29 5.5 33 13C29 20.5 23 23 18 23C13 23 7 20.5 3 13Z"
                  fill="#EEF4F0"
                  stroke="#08100E"
                  strokeWidth="2.2"
                />
                <circle cx="18" cy="13" r="5.5" fill={palette.eyeIrisOuter} />
                <circle cx="18" cy="13" r="2.6" fill="#0D1514" />
                <circle cx="16.4" cy="11.4" r="1.2" fill="#FFFFFF" />
              </svg>
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0e1715] bg-[#45c486]"
              />
            </div>

            <div>
              <p className="font-headline text-sm font-extrabold leading-tight text-[#edf4f2]">
                Eye Rescue
              </p>
              <p className="text-[11px] font-medium text-[#a3b5b0]">
                {isStrict && countdown !== null
                  ? `Chế độ Ép nghỉ • Tự mở sau ${countdown}s`
                  : isPlayingCustom
                    ? 'Đang phát nhạc báo nghỉ...'
                    : 'Trợ lý nhắc nghỉ mắt'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={mutedLocally ? 'Bật lại âm báo' : 'Tắt nhạc báo nghỉ'}
              onClick={handleToggleMute}
              className="rounded-full p-1.5 text-[#a3b5b0] transition-colors hover:bg-white/10 hover:text-white"
            >
              {mutedLocally ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            {!isStrict && (
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={handleDismiss}
                className="rounded-full p-1.5 text-[#a3b5b0] transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Chat message bubble */}
        <div className="px-4 pt-3 pb-2.5">
          <div
            className="rounded-2xl rounded-tl-md px-3.5 py-2.5 text-sm font-semibold leading-snug text-[#f2f7f5]"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              border: `1px solid ${palette.overlayCardBorder}`
            }}
          >
            {quote}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center justify-between gap-2 px-4 pb-3.5 pt-1">
          {!isStrict ? (
            <>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="rounded-full border border-white/12 bg-white/6 px-3.5 py-2 text-xs font-semibold text-[#c9d6d2] transition-colors hover:bg-white/12"
                >
                  Bỏ qua
                </button>
                <button
                  type="button"
                  onClick={handleSnooze}
                  className="inline-flex items-center gap-1 rounded-full bg-white/8 px-3 py-2 text-xs font-semibold text-[#c9d6d2] transition-colors hover:bg-white/14"
                >
                  <AlarmClock className="h-3.5 w-3.5" />
                  <span>Hoãn {snoozeMinutes}p</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-opacity hover:opacity-92"
                style={{ backgroundColor: palette.eyeAccent, color: '#081411' }}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Bắt đầu</span>
              </button>
            </>
          ) : (
            <>
              <span className="font-mono-timer text-xs font-bold" style={{ color: palette.eyeWarm }}>
                Còn {countdown ?? 0}s...
              </span>
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-opacity hover:opacity-92"
                style={{ backgroundColor: palette.eyeAccent, color: '#081411' }}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Bắt đầu ngay</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
