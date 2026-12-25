import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { AlarmClock, Play, Volume2, VolumeX, X } from 'lucide-react'
import { MAX_CUSTOM_SOUND_SECONDS } from '@shared/constants'
import { THEMES } from '@shared/themes'
import type { AppSettings, ThemeId, TimerSnapshot } from '@shared/types'
import { GiantEyeSVG } from '../components/GiantEyeSVG'
import { playSoundCue } from '../utils/audioSynth'

interface PreBreakToastPageProps {
  timer: TimerSnapshot | null
  settings: AppSettings | null
  themeId: ThemeId
}

const DRAG_STYLE = { WebkitAppRegion: 'drag' } as CSSProperties
const NO_DRAG_STYLE = { WebkitAppRegion: 'no-drag' } as CSSProperties

export function PreBreakToastPage({ timer, settings, themeId }: PreBreakToastPageProps) {
  const [mutedLocally, setMutedLocally] = useState(false)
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
  }

  useEffect(() => {
    document.documentElement.classList.add('er-transparent')
    document.body.classList.add('er-transparent')
    return () => {
      document.documentElement.classList.remove('er-transparent')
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
    <div className="h-full w-full bg-transparent">
      <div
        role="dialog"
        aria-label="Thông báo nghỉ mắt Eye Rescue"
        style={{
          ...DRAG_STYLE,
          background: `radial-gradient(circle at 50% 38%, ${palette.overlayRadial} 0%, ${palette.overlayBg}f7 68%, ${palette.overlayBg} 100%)`,
          border: `1px solid ${palette.overlayCardBorder}`,
          color: '#EDF4F2'
        }}
        className="animate-er-toast-in relative flex h-full w-full cursor-grab select-none flex-col items-center justify-between overflow-hidden rounded-3xl px-5 py-4 text-center active:cursor-grabbing"
      >
        {/* Top Row: Mini EYE RESCUE Pill + Quick Mute/Close */}
        <header className="relative flex w-full items-center justify-center">
          <div
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1"
            style={{
              backgroundColor: palette.overlayCardBg,
              border: `1px solid ${palette.overlayCardBorder}`
            }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: palette.eyeWarm }}
              aria-hidden="true"
            />
            <span className="text-[11px] font-semibold tracking-wider text-[#dce4e1]">
              EYE RESCUE
            </span>
          </div>

          <div
            style={NO_DRAG_STYLE}
            className="absolute right-0 top-1/2 flex -translate-y-1/2 items-center gap-0.5"
          >
            <button
              type="button"
              aria-label={mutedLocally ? 'Bật lại âm báo' : 'Tắt nhạc báo nghỉ'}
              onClick={handleToggleMute}
              className="rounded-full p-1.5 text-[#9fb2ac] transition-colors hover:bg-white/10 hover:text-white"
            >
              {mutedLocally ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            {!isStrict && (
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={handleDismiss}
                className="rounded-full p-1.5 text-[#9fb2ac] transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </header>

        {/* Centerpiece: Compact Iconic Intro Eye (Static) + Single Playful Quote */}
        <section className="my-auto flex flex-col items-center justify-center gap-2.5 px-1">
          <GiantEyeSVG mood="alert" themeId={themeId} width={144} height={102} />
          <h1 className="font-headline max-w-[340px] text-balance text-base font-extrabold leading-snug text-[#edf4f2]">
            {quote}
          </h1>
        </section>

        {/* Bottom Action Bar */}
        <footer
          style={NO_DRAG_STYLE}
          className="flex w-full items-center justify-center gap-2 pt-1"
        >
          {!isStrict ? (
            <>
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
                className="inline-flex items-center gap-1 rounded-full bg-white/8 px-3.5 py-2 text-xs font-semibold text-[#c9d6d2] transition-colors hover:bg-white/14"
              >
                <AlarmClock className="h-3.5 w-3.5" />
                <span>Hoãn {snoozeMinutes}p</span>
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-1.5 rounded-full px-4.5 py-2 text-xs font-bold transition-opacity hover:opacity-92"
                style={{ backgroundColor: palette.eyeAccent, color: '#081411' }}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Bắt đầu</span>
              </button>
            </>
          ) : (
            <div className="flex w-full items-center justify-between px-2">
              <span
                className="font-mono-timer text-xs font-bold"
                style={{ color: palette.eyeWarm }}
              >
                Ép nghỉ sau {countdown ?? 0}s
              </span>
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-1.5 rounded-full px-4.5 py-2 text-xs font-bold transition-opacity hover:opacity-92"
                style={{ backgroundColor: palette.eyeAccent, color: '#081411' }}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Bắt đầu ngay</span>
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  )
}
