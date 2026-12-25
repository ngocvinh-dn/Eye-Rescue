import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  AlarmClock,
  ArrowLeft,
  ExternalLink,
  Lock,
  Play,
  Settings,
  Unlock,
  Volume2,
  VolumeX,
  X
} from 'lucide-react'
import { ANIMATION_SPEEDS, MAX_CUSTOM_SOUND_SECONDS } from '@shared/constants'
import { THEME_ORDER, THEMES } from '@shared/themes'
import type { AnimationSpeed, AppSettings, ThemeId, TimerSnapshot } from '@shared/types'
import { playSoundCue } from '../utils/audioSynth'

interface PreBreakToastPageProps {
  timer: TimerSnapshot | null
  settings: AppSettings | null
  themeId: ThemeId
}

const DRAG_STYLE = { WebkitAppRegion: 'drag' } as CSSProperties
const NO_DRAG_STYLE = { WebkitAppRegion: 'no-drag' } as CSSProperties
const QUICK_INTERVALS = [15, 20, 30, 45] as const

export function PreBreakToastPage({ timer, settings, themeId }: PreBreakToastPageProps) {
  const [mutedLocally, setMutedLocally] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const stopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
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
      if (savedTimerRef.current) {
        clearTimeout(savedTimerRef.current)
      }
    }
  }, [])

  const quote = prompt?.quote ?? 'Nghỉ ngơi đi !!!'
  const isStrict = Boolean(prompt?.strictMode)
  const countdown = prompt?.countdownSeconds ?? timer?.preBreakSecondsLeft
  const snoozeMinutes = prompt?.snoozeMinutes ?? settings?.snoozeMinutes ?? 5

  // Keep Strict Mode countdown free of quick-settings override.
  useEffect(() => {
    if (isStrict && settingsOpen) {
      setSettingsOpen(false)
      void window.eyeRescue.setToastExpanded(false)
    }
  }, [isStrict, settingsOpen])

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

  function handleToggleQuickSettings(): void {
    if (isStrict) return
    const next = !settingsOpen
    if (next) {
      stopAudio()
    }
    setSettingsOpen(next)
    void window.eyeRescue.setToastExpanded(next)
  }

  function handleOpenFullDashboard(): void {
    stopAudio()
    void window.eyeRescue.openDashboard('timer')
  }

  async function handleQuickPatch(patch: Partial<AppSettings>): Promise<void> {
    const res = await window.eyeRescue.updateSettings(patch)
    if (res.ok) {
      setSavedNotice(true)
      if (savedTimerRef.current) {
        clearTimeout(savedTimerRef.current)
      }
      savedTimerRef.current = setTimeout(() => {
        setSavedNotice(false)
      }, 1300)
    }
  }

  const cardBackground = `radial-gradient(ellipse 90% 80% at 50% 38%, ${palette.toastGlow} 0%, transparent 74%), ${palette.toastBg}`

  return (
    <div className="h-full w-full bg-transparent">
      <div
        role="dialog"
        aria-label="Thông báo nghỉ mắt Eye Rescue"
        style={{
          ...DRAG_STYLE,
          background: cardBackground,
          border: `1px solid ${palette.toastBorder}`,
          color: '#F0F4F2'
        }}
        className="animate-er-toast-in relative flex h-full w-full cursor-grab select-none flex-col items-center justify-between overflow-hidden rounded-3xl px-5 py-3.5 text-center active:cursor-grabbing"
      >
        {!settingsOpen ? (
          <>
            {/* Top Row: Quick Settings (left) + EYE RESCUE Pill (center) + Mute/Close (right) */}
            <header className="relative flex w-full items-center justify-center">
              {!isStrict && (
                <div
                  style={NO_DRAG_STYLE}
                  className="absolute left-0 top-1/2 flex -translate-y-1/2 items-center"
                >
                  <button
                    type="button"
                    aria-label="Cài đặt nhanh"
                    title="Cài đặt nhanh"
                    onClick={handleToggleQuickSettings}
                    className="rounded-full p-1.5 text-[#b5c4bf] transition-colors hover:bg-white/12 hover:text-white"
                  >
                    <Settings className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  border: `1px solid ${palette.toastBorder}`
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: palette.eyeWarm }}
                  aria-hidden="true"
                />
                <span className="text-[11px] font-semibold tracking-wider text-[#e4ece9]">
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
                  className="rounded-full p-1.5 text-[#b5c4bf] transition-colors hover:bg-white/12 hover:text-white"
                >
                  {mutedLocally ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                {!isStrict && (
                  <button
                    type="button"
                    aria-label="Đóng thông báo"
                    onClick={handleDismiss}
                    className="rounded-full p-1.5 text-[#b5c4bf] transition-colors hover:bg-white/12 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </header>

            {/* Centerpiece: Clean Playful Quote Only */}
            <section className="my-auto flex flex-col items-center justify-center px-2 py-2">
              <h1 className="font-headline max-w-[344px] text-balance text-lg font-extrabold leading-snug text-[#f2f6f4]">
                {quote}
              </h1>
            </section>

            {/* Bottom Action Bar */}
            <footer
              style={NO_DRAG_STYLE}
              className="flex w-full items-center justify-center gap-2 pt-0.5"
            >
              {!isStrict ? (
                <>
                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="rounded-full border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-semibold text-[#d6e0dc] transition-colors hover:bg-white/15"
                  >
                    Bỏ qua
                  </button>
                  <button
                    type="button"
                    onClick={handleSnooze}
                    className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3.5 py-2 text-xs font-semibold text-[#d6e0dc] transition-colors hover:bg-white/16"
                  >
                    <AlarmClock className="h-3.5 w-3.5" />
                    <span>Hoãn {snoozeMinutes}p</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStart}
                    className="inline-flex items-center gap-1.5 rounded-full px-4.5 py-2 text-xs font-bold transition-opacity hover:opacity-92"
                    style={{ backgroundColor: palette.eyeAccent, color: '#0d1513' }}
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
                    style={{ backgroundColor: palette.eyeAccent, color: '#0d1513' }}
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Bắt đầu ngay</span>
                  </button>
                </div>
              )}
            </footer>
          </>
        ) : (
          /* Inline Quick Settings Panel (392 x 326) */
          <div className="flex h-full w-full flex-col justify-between text-left">
            <header className="relative flex w-full items-center justify-between">
              <button
                type="button"
                style={NO_DRAG_STYLE}
                aria-label="Quay lại thông báo"
                onClick={handleToggleQuickSettings}
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-[#c5d2ce] transition-colors hover:bg-white/12 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại</span>
              </button>

              <span className="text-[11px] font-bold tracking-wider text-[#e4ece9]">
                {savedNotice ? 'ĐÃ LƯU ✓' : 'CÀI ĐẶT NHANH'}
              </span>

              <button
                type="button"
                aria-label="Mở cài đặt đầy đủ"
                onClick={handleOpenFullDashboard}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-white/12"
                style={{ ...NO_DRAG_STYLE, color: palette.eyeAccent }}
              >
                <span>Mở đầy đủ</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            </header>

            <div style={NO_DRAG_STYLE} className="my-auto space-y-2.5 pt-1">
              {/* Row 1: Work interval */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#b9c8c3]">
                  Chu kỳ nghỉ
                  {settings && !QUICK_INTERVALS.includes(settings.workIntervalMinutes as 15 | 20 | 30 | 45)
                    ? ` (${settings.workIntervalMinutes}p)`
                    : ''}
                </span>
                <div className="flex items-center gap-1">
                  {QUICK_INTERVALS.map((mins) => {
                    const active = settings?.workIntervalMinutes === mins
                    return (
                      <button
                        key={mins}
                        type="button"
                        aria-label={`Đặt chu kỳ ${mins} phút`}
                        onClick={() => void handleQuickPatch({ workIntervalMinutes: mins })}
                        className="rounded-full px-2.5 py-1 font-mono-timer text-xs font-bold transition-colors"
                        style={
                          active
                            ? { backgroundColor: palette.eyeAccent, color: '#0d1513' }
                            : { backgroundColor: 'rgba(255,255,255,0.08)', color: '#d6e0dc' }
                        }
                      >
                        {mins}p
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Row 2: Animation speed */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#b9c8c3]">Tốc độ tập</span>
                <div className="flex items-center gap-1">
                  {ANIMATION_SPEEDS.map((spd: AnimationSpeed) => {
                    const active = settings?.animationSpeed === spd
                    return (
                      <button
                        key={spd}
                        type="button"
                        aria-label={`Đặt tốc độ ${spd}x`}
                        onClick={() => void handleQuickPatch({ animationSpeed: spd })}
                        className="rounded-full px-2 py-1 font-mono-timer text-xs font-bold transition-colors"
                        style={
                          active
                            ? { backgroundColor: palette.eyeAccent, color: '#0d1513' }
                            : { backgroundColor: 'rgba(255,255,255,0.08)', color: '#d6e0dc' }
                        }
                      >
                        {spd}x
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Row 3: Quick utility toggles (Sound & Strict Mode) */}
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings?.soundEnabled)}
                  aria-label="Bật tắt âm báo nhanh"
                  onClick={() =>
                    void handleQuickPatch({ soundEnabled: !(settings?.soundEnabled ?? true) })
                  }
                  className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors"
                  style={
                    settings?.soundEnabled
                      ? {
                          backgroundColor: 'rgba(255,255,255,0.12)',
                          borderColor: palette.toastBorder,
                          color: '#f2f6f4'
                        }
                      : {
                          backgroundColor: 'rgba(255,255,255,0.04)',
                          borderColor: 'rgba(255,255,255,0.10)',
                          color: '#9fb0aa'
                        }
                  }
                >
                  <span className="inline-flex items-center gap-1.5">
                    {settings?.soundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" style={{ color: palette.eyeAccent }} />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                    <span>Âm báo</span>
                  </span>
                  <span
                    className="text-[11px] font-bold"
                    style={{ color: settings?.soundEnabled ? palette.eyeAccent : '#8d9e98' }}
                  >
                    {settings?.soundEnabled ? 'Bật' : 'Tắt'}
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings?.strictMode)}
                  aria-label="Bật tắt chế độ ép nghỉ nhanh"
                  onClick={() =>
                    void handleQuickPatch({ strictMode: !(settings?.strictMode ?? false) })
                  }
                  className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors"
                  style={
                    settings?.strictMode
                      ? {
                          backgroundColor: 'rgba(255,255,255,0.12)',
                          borderColor: palette.toastBorder,
                          color: '#f2f6f4'
                        }
                      : {
                          backgroundColor: 'rgba(255,255,255,0.04)',
                          borderColor: 'rgba(255,255,255,0.10)',
                          color: '#9fb0aa'
                        }
                  }
                >
                  <span className="inline-flex items-center gap-1.5">
                    {settings?.strictMode ? (
                      <Lock className="h-3.5 w-3.5" style={{ color: palette.eyeWarm }} />
                    ) : (
                      <Unlock className="h-3.5 w-3.5" />
                    )}
                    <span>Ép nghỉ</span>
                  </span>
                  <span
                    className="text-[11px] font-bold"
                    style={{ color: settings?.strictMode ? palette.eyeWarm : '#8d9e98' }}
                  >
                    {settings?.strictMode ? 'Bật' : 'Tắt'}
                  </span>
                </button>
              </div>

              {/* Row 4: 5 Theme swatches */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="min-w-0">
                  <span className="text-xs font-medium text-[#b9c8c3]">Theme: </span>
                  <span className="text-xs font-bold text-[#f2f6f4]">{palette.name}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {THEME_ORDER.map((id) => {
                    const item = THEMES[id]
                    const active = id === themeId
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-label={`Chọn nhanh theme ${item.name}`}
                        title={item.name}
                        onClick={() => void handleQuickPatch({ theme: id })}
                        className="h-6 w-6 rounded-full border transition-transform hover:scale-110"
                        style={{
                          background: `linear-gradient(135deg, ${item.previewSwatches[0]} 48%, ${item.previewSwatches[1]} 52%)`,
                          borderColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.28)',
                          boxShadow: active ? `0 0 0 2px ${palette.eyeAccent}` : 'none'
                        }}
                      />
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Bottom bar in Quick Settings: quick resume break */}
            <footer
              style={NO_DRAG_STYLE}
              className="flex w-full items-center justify-between border-t border-white/10 pt-2"
            >
              <button
                type="button"
                onClick={handleDismiss}
                className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#c5d2ce] transition-colors hover:bg-white/10"
              >
                Bỏ qua
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-opacity hover:opacity-92"
                style={{ backgroundColor: palette.eyeAccent, color: '#0d1513' }}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Bắt đầu nghỉ</span>
              </button>
            </footer>
          </div>
        )}
      </div>
    </div>
  )
}
