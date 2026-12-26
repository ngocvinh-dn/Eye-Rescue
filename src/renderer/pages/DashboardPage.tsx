import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlarmClock,
  AlertTriangle,
  BellRing,
  Check,
  Eye,
  Gauge,
  LayoutGrid,
  Music,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Upload,
  Volume2,
  X
} from 'lucide-react'
import {
  ANIMATION_SPEEDS,
  EXERCISE_ORDER,
  EXERCISES,
  GUIDE_ICON_PRESETS,
  normalizeGuideMarker
} from '@shared/constants'
import { THEME_ORDER, THEMES } from '@shared/themes'
import type {
  AnimationSpeed,
  AppSettings,
  DashboardTabId,
  ExerciseId,
  PickedAudioFile,
  ThemeId,
  TimerSnapshot
} from '@shared/types'
import { AudioTrimmerModal } from '../components/AudioTrimmerModal'
import { ExerciseMiniIcon } from '../components/ExerciseMiniIcon'
import { ToggleSwitch } from '../components/ToggleSwitch'
import { playSoundCue } from '../utils/audioSynth'

type TabId = DashboardTabId

interface DashboardPageProps {
  settings: AppSettings | null
  timer: TimerSnapshot | null
  settingsRecovered: boolean
  onDismissRecovered: () => void
  onSettingsChange: (next: AppSettings) => void
  onTimerChange: (next: TimerSnapshot) => void
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function statusDescription(timer: TimerSnapshot, settings: AppSettings): string {
  switch (timer.phase) {
    case 'running':
      return `Chu kỳ ${settings.workIntervalMinutes} phút • Đang chạy ngầm ở System Tray`
    case 'prompt_waiting':
      return 'Đến giờ nghỉ mắt — đang hiển thị khung thông báo góc phải'
    case 'paused':
      return 'Bộ đếm đang tạm dừng'
    case 'idle_paused':
      return 'Đang tạm dừng vì bạn rời máy — tự reset khi quay lại'
    case 'deferred_fullscreen':
      return 'Đang tự hoãn vì có ứng dụng toàn màn hình'
    case 'pre_break':
      return `Chế độ Ép nghỉ — sắp bắt đầu sau ${timer.preBreakSecondsLeft ?? 0}s`
    case 'break_active':
      return 'Đang trong phiên nghỉ mắt'
  }
}

export function DashboardPage({
  settings,
  timer,
  settingsRecovered,
  onDismissRecovered,
  onSettingsChange,
  onTimerChange
}: DashboardPageProps) {
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [selectedDeepExercises, setSelectedDeepExercises] = useState<ExerciseId[]>(['figure8'])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [saveToast, setSaveToast] = useState<string | null>(null)
  const [confirmingUninstall, setConfirmingUninstall] = useState(false)
  const [uninstallStatus, setUninstallStatus] = useState<string | null>(null)

  // Custom emoji input (run.vn paste support)
  const [customEmojiDraft, setCustomEmojiDraft] = useState('')

  // Audio Trimmer & preview player
  const [pendingAudioFile, setPendingAudioFile] = useState<PickedAudioFile | null>(null)
  const [playingSoundId, setPlayingSoundId] = useState<string | null>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)

  const stopPreviewAudio = (): void => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause()
      previewAudioRef.current.currentTime = 0
      previewAudioRef.current = null
    }
    setPlayingSoundId(null)
  }

  useEffect(() => {
    const offNavigate = window.eyeRescue.onNavigateTab((tab) => {
      setActiveTab(tab)
    })
    return () => {
      offNavigate()
      stopPreviewAudio()
    }
  }, [])

  const orderedSelectedDeep = useMemo(
    () => EXERCISE_ORDER.filter((id) => selectedDeepExercises.includes(id)),
    [selectedDeepExercises]
  )

  if (!settings || !timer) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--er-surface)] text-[var(--er-on-surface)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[var(--er-primary)] border-t-transparent" />
          <p className="text-sm text-[var(--er-on-surface-variant)]">Đang khởi tạo Eye Rescue...</p>
        </div>
      </div>
    )
  }

  const activePalette = THEMES[settings.theme]
  const orderedScheduledExercises = EXERCISE_ORDER.filter((id) =>
    settings.enabledExercises.includes(id)
  )

  async function patchSettings(patch: Partial<AppSettings>): Promise<void> {
    setErrorMessage(null)
    const res = await window.eyeRescue.updateSettings(patch)
    if (!res.ok) {
      setErrorMessage(res.error.message)
      return
    }
    onSettingsChange(res.data)
    setSaveToast('Đã lưu')
    setTimeout(() => setSaveToast(null), 1600)
  }

  function toggleDeepChip(id: ExerciseId): void {
    setSelectedDeepExercises((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  function toggleScheduledExercise(id: ExerciseId): void {
    if (!settings) return
    const exists = settings.enabledExercises.includes(id)
    const nextList = exists
      ? settings.enabledExercises.filter((item) => item !== id)
      : EXERCISE_ORDER.filter((item) => item === id || settings.enabledExercises.includes(item))
    void patchSettings({ enabledExercises: nextList })
  }

  function toggleSelectedSound(soundId: string): void {
    if (!settings) return
    const exists = settings.selectedSoundIds.includes(soundId)
    const nextIds = exists
      ? settings.selectedSoundIds.filter((id) => id !== soundId)
      : [...settings.selectedSoundIds, soundId]
    void patchSettings({ selectedSoundIds: nextIds })
  }

  async function handlePickAudio(): Promise<void> {
    setErrorMessage(null)
    stopPreviewAudio()
    const res = await window.eyeRescue.pickAudioFile()
    if (!res.ok) {
      setErrorMessage(res.error.message)
      return
    }
    if (res.data) {
      setPendingAudioFile(res.data)
    }
  }

  async function handleSaveTrimmedSound(payload: {
    name: string
    durationSeconds: number
    wavBase64: string
  }): Promise<void> {
    setErrorMessage(null)
    const res = await window.eyeRescue.saveTrimmedSound(payload)
    if (!res.ok) {
      setErrorMessage(res.error.message)
      return
    }
    onSettingsChange(res.data)
    setPendingAudioFile(null)
    setSaveToast('Đã lưu đoạn nhạc')
    setTimeout(() => setSaveToast(null), 2000)
  }

  async function handleDeleteCustomSound(soundId: string): Promise<void> {
    if (playingSoundId === soundId) stopPreviewAudio()
    setErrorMessage(null)
    const res = await window.eyeRescue.deleteCustomSound(soundId)
    if (!res.ok) {
      setErrorMessage(res.error.message)
      return
    }
    onSettingsChange(res.data)
  }

  async function handlePreviewCustomSound(soundId: string): Promise<void> {
    if (playingSoundId === soundId) {
      stopPreviewAudio()
      return
    }
    stopPreviewAudio()
    const res = await window.eyeRescue.readCustomSoundDataUrl(soundId)
    if (!res.ok) {
      setErrorMessage(res.error.message)
      return
    }
    try {
      const audio = new Audio(res.data)
      audio.volume = Math.max(0.1, Math.min(1, settings?.soundVolume ?? 0.65))
      audio.onended = () => stopPreviewAudio()
      previewAudioRef.current = audio
      setPlayingSoundId(soundId)
      await audio.play()
    } catch {
      stopPreviewAudio()
    }
  }

  function handleApplyCustomEmoji(): void {
    const normalized = normalizeGuideMarker(customEmojiDraft)
    if (!normalized || normalized === 'dot') return
    void patchSettings({ guideMarker: normalized })
    setCustomEmojiDraft('')
  }

  async function handleTogglePause(): Promise<void> {
    setErrorMessage(null)
    const res =
      timer?.phase === 'paused'
        ? await window.eyeRescue.resumeTimer()
        : await window.eyeRescue.pauseTimer()
    if (!res.ok) {
      setErrorMessage(res.error.message)
      return
    }
    onTimerChange(res.data)
  }

  async function handleSnooze(): Promise<void> {
    setErrorMessage(null)
    const res = await window.eyeRescue.snoozeTimer()
    if (!res.ok) {
      setErrorMessage(res.error.message)
      return
    }
    onTimerChange(res.data)
  }

  async function handleStartBreakNow(): Promise<void> {
    setErrorMessage(null)
    const res = await window.eyeRescue.startBreakNow()
    if (!res.ok) {
      setErrorMessage(res.error.message)
    }
  }

  async function handlePreviewCornerPrompt(): Promise<void> {
    setErrorMessage(null)
    const res = await window.eyeRescue.openPromptNow()
    if (!res.ok) {
      setErrorMessage(res.error.message)
    }
  }

  async function handleStartAllSix(): Promise<void> {
    setErrorMessage(null)
    const res = await window.eyeRescue.startCustomExercises([...EXERCISE_ORDER])
    if (!res.ok) {
      setErrorMessage(res.error.message)
    }
  }

  async function handleStartSelectedDeep(): Promise<void> {
    if (orderedSelectedDeep.length === 0) return
    setErrorMessage(null)
    const res = await window.eyeRescue.startCustomExercises(orderedSelectedDeep)
    if (!res.ok) {
      setErrorMessage(res.error.message)
    }
  }

  async function handleResetDefaults(): Promise<void> {
    setErrorMessage(null)
    const res = await window.eyeRescue.resetSettings()
    if (!res.ok) {
      setErrorMessage(res.error.message)
      return
    }
    onSettingsChange(res.data)
    setSaveToast('Đã khôi phục mặc định')
    setTimeout(() => setSaveToast(null), 1800)
  }

  async function handleConfirmUninstall(): Promise<void> {
    setErrorMessage(null)
    stopPreviewAudio()
    const res = await window.eyeRescue.uninstallApp()
    if (!res.ok) {
      setErrorMessage(res.error.message)
      setConfirmingUninstall(false)
      return
    }
    setConfirmingUninstall(false)
    if (res.data.mode === 'nsis_launched') {
      setUninstallStatus('Đang mở trình gỡ cài đặt Windows...')
    } else if (res.data.mode === 'portable_cleaned') {
      setUninstallStatus(
        'Đã tắt khởi động cùng Windows & dọn cấu hình. Đang mở thư mục chứa file .exe...'
      )
    } else {
      setUninstallStatus('Đã tắt khởi động cùng Windows và dọn sạch dữ liệu cấu hình.')
    }
  }

  const isPaused = timer.phase === 'paused'

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--er-surface)] text-[var(--er-on-surface)]">
      {/* Left Navigation Sidebar */}
      <aside className="flex w-[240px] shrink-0 flex-col justify-between border-r border-[var(--er-outline-variant)] bg-[var(--er-surface-low)] p-4">
        <div className="flex flex-col gap-6">
          {/* App Brand */}
          <div className="flex items-center gap-3 px-1.5 pt-1">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--er-outline-variant)] bg-[var(--er-secondary-container)]">
              <svg width="28" height="20" viewBox="0 0 36 26" fill="none" aria-hidden="true">
                <path
                  d="M3 13C7 5.5 13 3 18 3C23 3 29 5.5 33 13C29 20.5 23 23 18 23C13 23 7 20.5 3 13Z"
                  fill="#F5F8F4"
                  stroke="#0D1514"
                  strokeWidth="2.4"
                />
                <circle cx="18" cy="13" r="5.5" fill={activePalette.eyeIrisOuter} />
                <circle cx="18" cy="13" r="2.6" fill="#0D1514" />
                <circle cx="16.4" cy="11.4" r="1.2" fill="#FFFFFF" />
              </svg>
            </div>
            <div>
              <h1 className="font-headline text-lg font-extrabold leading-tight">Eye Rescue</h1>
              <p className="text-xs font-medium text-[var(--er-on-surface-variant)]">
                v1.1.3 • Offline Tray
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex flex-col gap-1.5" aria-label="Điều hướng chính">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                activeTab === 'overview'
                  ? 'bg-[var(--er-secondary-container)] text-[var(--er-on-secondary-container)]'
                  : 'text-[var(--er-on-surface-variant)] hover:bg-[var(--er-surface-container)]'
              }`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span>Tổng quan & Tập sâu</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('timer')}
              className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                activeTab === 'timer'
                  ? 'bg-[var(--er-secondary-container)] text-[var(--er-on-secondary-container)]'
                  : 'text-[var(--er-on-surface-variant)] hover:bg-[var(--er-surface-container)]'
              }`}
            >
              <Timer className="h-4 w-4 shrink-0" />
              <span>Bộ đếm & Bài tập</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('background')}
              className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                activeTab === 'background'
                  ? 'bg-[var(--er-secondary-container)] text-[var(--er-on-secondary-container)]'
                  : 'text-[var(--er-on-surface-variant)] hover:bg-[var(--er-surface-container)]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span>Nhạc, Theme & Hệ thống</span>
            </button>
          </nav>
        </div>

        {/* Sidebar Footer: Quick 5-Theme Swatch Switcher */}
        <div className="flex flex-col gap-2.5 border-t border-[var(--er-outline-variant)] pt-3">
          <div className="flex flex-col gap-2 rounded-2xl bg-[var(--er-surface-container)] px-3 py-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--er-on-surface-variant)]">
              <span className="inline-flex items-center gap-1.5">
                <Palette className="h-3.5 w-3.5 text-[var(--er-primary)]" />
                <span>Theme</span>
              </span>
              <span data-testid="active-theme-name" className="text-[var(--er-on-surface)]">
                {activePalette.name}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1.5">
              {THEME_ORDER.map((id: ThemeId) => {
                const t = THEMES[id]
                const selected = settings.theme === id
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={`Chọn theme ${t.name}`}
                    aria-pressed={selected}
                    title={`${t.name} — ${t.subtitle}`}
                    onClick={() => void patchSettings({ theme: id })}
                    className={`relative flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform hover:scale-108 ${
                      selected
                        ? 'scale-108 border-[var(--er-primary)] ring-2 ring-[var(--er-primary)]/30'
                        : 'border-[var(--er-outline-variant)]'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${t.previewSwatches[0]} 50%, ${t.previewSwatches[1]} 50%)`
                    }}
                  >
                    {selected && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                  </button>
                )
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void window.eyeRescue.minimizeToTray()}
            className="rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--er-on-surface-variant)] transition-colors hover:bg-[var(--er-surface-container)]"
          >
            Thu gọn xuống System Tray
          </button>
        </div>
      </aside>

      {/* Right Main Scrollable Content */}
      <main className="flex-1 overflow-y-auto px-7 py-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-5">
          {settingsRecovered && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--er-warning)]/40 bg-[var(--er-tertiary-container)] px-4 py-3 text-sm text-[var(--er-on-tertiary-container)]"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  File cài đặt trước đó bị hỏng nên đã được sao lưu và khôi phục về mặc định.
                </span>
              </div>
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={onDismissRecovered}
                className="rounded-lg p-1 hover:bg-black/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              data-testid="settings-error-banner"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--er-error)]/40 bg-[var(--er-error-container)] px-4 py-3 text-sm font-medium text-[var(--er-on-error-container)]"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                aria-label="Đóng thông báo lỗi"
                onClick={() => setErrorMessage(null)}
                className="rounded-lg p-1 hover:bg-black/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW & DEEP PRACTICE */}
          {activeTab === 'overview' && (
            <>
              <section className="flex flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--er-on-surface-variant)]">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          timer.phase === 'running'
                            ? 'bg-[var(--er-success)]'
                            : 'bg-[var(--er-warning)]'
                        }`}
                      />
                      <span>{statusDescription(timer, settings)}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-baseline gap-3">
                      <span
                        data-testid="dashboard-timer"
                        className="font-mono-timer text-5xl font-bold tracking-tight text-[var(--er-primary)]"
                      >
                        {formatClock(timer.remainingSeconds)}
                      </span>
                      <span className="text-xs font-medium text-[var(--er-on-surface-variant)]">
                        {settings.exerciseEnabled
                          ? `Bài tập (${orderedScheduledExercises.length}${settings.randomizeExercises ? ' • Ngẫu nhiên' : ''}): ${orderedScheduledExercises
                              .map((id) => EXERCISES[id].label)
                              .join(', ')}`
                          : 'Chỉ nhìn ra xa'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleStartBreakNow()}
                      className="inline-flex items-center gap-2 rounded-full bg-[var(--er-primary)] px-5 py-2.5 text-sm font-bold text-[var(--er-on-primary)] transition-opacity hover:opacity-92"
                    >
                      <Eye className="h-4 w-4" />
                      <span>Nghỉ ngay</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleTogglePause()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--er-secondary-container)] px-4 py-2.5 text-sm font-semibold text-[var(--er-on-secondary-container)] transition-opacity hover:opacity-90"
                    >
                      {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                      <span>{isPaused ? 'Tiếp tục' : 'Tạm dừng'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleSnooze()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--er-outline-variant)] bg-[var(--er-surface-container)] px-4 py-2.5 text-sm font-semibold text-[var(--er-on-surface)] transition-colors hover:bg-[var(--er-surface-high)]"
                    >
                      <AlarmClock className="h-4 w-4" />
                      <span>Hoãn {settings.snoozeMinutes}p</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--er-outline-variant)]/55 pt-3 text-xs text-[var(--er-on-surface-variant)]">
                  <span>
                    Tốc độ hoạt ảnh:{' '}
                    <strong className="font-mono-timer text-[var(--er-primary)]">
                      {settings.animationSpeed}x
                    </strong>{' '}
                    • Chấm dẫn đường:{' '}
                    <strong>{settings.guideMarker === 'dot' ? 'Chấm sáng' : settings.guideMarker}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handlePreviewCornerPrompt()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--er-surface-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--er-on-surface)] transition-colors hover:bg-[var(--er-surface-high)]"
                  >
                    <BellRing className="h-3.5 w-3.5 text-[var(--er-primary)]" />
                    <span>Thử thông báo góc phải</span>
                  </button>
                </div>
              </section>

              {/* Deep Practice Card */}
              <section className="flex flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-headline text-xl font-extrabold">Tập mắt chuyên sâu</h2>
                    <p className="mt-0.5 text-sm text-[var(--er-on-surface-variant)]">
                      Chọn bài tập theo quỹ đạo hoặc tập trọn bộ 6 bài bất cứ lúc nào
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleStartAllSix()}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--er-primary)] px-5 py-2.5 text-sm font-bold text-[var(--er-on-primary)] transition-opacity hover:opacity-92"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Tập đủ 6 bài</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {EXERCISE_ORDER.map((id) => {
                    const selected = selectedDeepExercises.includes(id)
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleDeepChip(id)}
                        className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition-all ${
                          selected
                            ? 'border-[var(--er-primary)] bg-[var(--er-secondary-container)] text-[var(--er-on-secondary-container)]'
                            : 'border-[var(--er-outline-variant)] bg-[var(--er-surface)] text-[var(--er-on-surface)] hover:bg-[var(--er-surface-container)]'
                        }`}
                      >
                        <ExerciseMiniIcon exerciseId={id} className="h-4 w-4 shrink-0" />
                        <span>{EXERCISES[id].label}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs text-[var(--er-on-surface-variant)]">
                      {orderedSelectedDeep.length === 0
                        ? 'Chọn ít nhất 1 bài để bắt đầu'
                        : `Đã chọn ${orderedSelectedDeep.length} bài tập`}
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--er-outline-variant)]/80 bg-[var(--er-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--er-on-surface)] transition-colors hover:bg-[var(--er-surface-container)]">
                      <input
                        type="checkbox"
                        checked={settings.randomizeExercises}
                        onChange={(e) =>
                          void patchSettings({ randomizeExercises: e.target.checked })
                        }
                        className="h-3.5 w-3.5 cursor-pointer rounded accent-[var(--er-primary)]"
                      />
                      <Shuffle className="h-3.5 w-3.5 shrink-0 text-[var(--er-primary)]" />
                      <span>Tập ngẫu nhiên</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={orderedSelectedDeep.length === 0}
                    onClick={() => void handleStartSelectedDeep()}
                    className="rounded-full bg-[var(--er-secondary-container)] px-5 py-2 text-sm font-semibold text-[var(--er-on-secondary-container)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Tập bài đã chọn
                  </button>
                </div>
              </section>

              {/* Quick Smart Controls */}
              <section className="flex flex-col gap-3 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-lg font-extrabold">
                    Cài đặt chạy ngầm thông minh
                  </h2>
                  <span className="text-xs font-medium text-[var(--er-primary)]">
                    {saveToast ?? 'Tự động lưu'}
                  </span>
                </div>

                <div className="divide-y divide-[var(--er-outline-variant)]/60">
                  <div className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-semibold">Chế độ Ép nghỉ (Strict Mode)</p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        Đếm ngược 10s rồi tự bung ép nghỉ & khóa bỏ qua (thoát khẩn: Ctrl+Shift+Alt+E)
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={settings.strictMode}
                      onChange={(checked) => void patchSettings({ strictMode: checked })}
                      label="Chế độ Ép nghỉ (Strict Mode)"
                    />
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-semibold">
                        Tự dừng khi rời máy (&gt;{settings.idleThresholdMinutes} phút)
                      </p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        Tự tạm dừng khi khóa màn hình / rời máy và reset chu kỳ khi quay lại
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={settings.autoPauseOnIdle}
                      onChange={(checked) => void patchSettings({ autoPauseOnIdle: checked })}
                      label="Tự dừng khi rời máy"
                    />
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-semibold">Tự hoãn khi mở app toàn màn hình</p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        Không cắt ngang khi đang xem phim, chơi game hoặc thuyết trình fullscreen
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={settings.deferOnFullscreenApp}
                      onChange={(checked) => void patchSettings({ deferOnFullscreenApp: checked })}
                      label="Tự hoãn khi mở app toàn màn hình"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold">Âm thanh & Nhạc báo nghỉ</p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        {settings.selectedSoundIds.length === 0
                          ? 'Đang dùng chuông mặc định Eye Rescue'
                          : settings.selectedSoundIds.length === 1
                            ? 'Đang phát 1 bài nhạc tùy chỉnh đã chọn'
                            : `Phát random trong ${settings.selectedSoundIds.length} bài nhạc đã chọn`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        aria-label="Nghe thử âm thanh"
                        disabled={!settings.soundEnabled}
                        onClick={() =>
                          playSoundCue('look-away-done', settings.soundEnabled, settings.soundVolume)
                        }
                        className="rounded-lg p-1.5 text-[var(--er-primary)] hover:bg-[var(--er-surface-container)] disabled:opacity-40"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      <input
                        type="range"
                        aria-label="Âm lượng thông báo"
                        min={0}
                        max={100}
                        value={Math.round(settings.soundVolume * 100)}
                        disabled={!settings.soundEnabled}
                        onChange={(e) =>
                          void patchSettings({ soundVolume: Number(e.target.value) / 100 })
                        }
                        className="h-1.5 w-24 cursor-pointer accent-[var(--er-primary)] disabled:opacity-40"
                      />
                      <ToggleSwitch
                        checked={settings.soundEnabled}
                        onChange={(checked) => void patchSettings({ soundEnabled: checked })}
                        label="Âm thanh nhắc"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-semibold">Tự khởi động cùng Windows</p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        Chạy ẩn vào System Tray khi mở máy (không cần quyền Admin)
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={settings.launchAtStartup}
                      onChange={(checked) => void patchSettings({ launchAtStartup: checked })}
                      label="Tự khởi động cùng Windows"
                    />
                  </div>
                </div>
              </section>
            </>
          )}

          {/* TAB 2: TIMER, EXERCISES, SPEED & GUIDE ICON */}
          {activeTab === 'timer' && (
            <>
              <section className="flex flex-col gap-5 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-xl font-extrabold">Tùy chỉnh bộ đếm</h2>
                  <span className="text-xs font-medium text-[var(--er-primary)]">
                    {saveToast ?? 'Tự động lưu'}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="work-interval" className="text-sm font-semibold">
                      Chu kỳ làm việc
                    </label>
                    <span className="font-mono-timer text-sm font-bold text-[var(--er-primary)]">
                      {settings.workIntervalMinutes} phút
                    </span>
                  </div>
                  <input
                    id="work-interval"
                    type="range"
                    min={1}
                    max={90}
                    value={settings.workIntervalMinutes}
                    onChange={(e) =>
                      void patchSettings({ workIntervalMinutes: Number(e.target.value) })
                    }
                    className="w-full cursor-pointer accent-[var(--er-primary)]"
                  />
                  <div className="flex gap-2">
                    {[15, 20, 30, 45, 60].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => void patchSettings({ workIntervalMinutes: m })}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                          settings.workIntervalMinutes === m
                            ? 'bg-[var(--er-primary)] text-[var(--er-on-primary)]'
                            : 'bg-[var(--er-surface-container)] text-[var(--er-on-surface-variant)] hover:bg-[var(--er-surface-high)]'
                        }`}
                      >
                        {m} phút
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div className="flex flex-col gap-1.5 rounded-2xl bg-[var(--er-surface)] p-4">
                    <div className="flex items-center justify-between">
                      <label htmlFor="pre-break-sec" className="text-sm font-semibold">
                        Đếm ngược Strict Mode
                      </label>
                      <span className="font-mono-timer text-xs font-bold text-[var(--er-primary)]">
                        {settings.preBreakWarningSeconds}s
                      </span>
                    </div>
                    <input
                      id="pre-break-sec"
                      type="range"
                      min={0}
                      max={30}
                      step={5}
                      value={settings.preBreakWarningSeconds}
                      onChange={(e) =>
                        void patchSettings({ preBreakWarningSeconds: Number(e.target.value) })
                      }
                      className="w-full cursor-pointer accent-[var(--er-primary)]"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5 rounded-2xl bg-[var(--er-surface)] p-4">
                    <div className="flex items-center justify-between">
                      <label htmlFor="snooze-min" className="text-sm font-semibold">
                        Thời gian Hoãn
                      </label>
                      <span className="font-mono-timer text-xs font-bold text-[var(--er-primary)]">
                        {settings.snoozeMinutes} phút
                      </span>
                    </div>
                    <input
                      id="snooze-min"
                      type="range"
                      min={1}
                      max={20}
                      value={settings.snoozeMinutes}
                      onChange={(e) =>
                        void patchSettings({ snoozeMinutes: Number(e.target.value) })
                      }
                      className="w-full cursor-pointer accent-[var(--er-primary)]"
                    />
                  </div>
                </div>
              </section>

              {/* Step 1 & Step 2 (Run ALL checked exercises) + Animation Speed */}
              <section className="flex flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <h2 className="font-headline text-xl font-extrabold">
                  Các bước trong mỗi phiên nghỉ
                </h2>

                <div className="flex flex-col gap-3 rounded-2xl border border-[var(--er-outline-variant)] bg-[var(--er-surface)] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold">Bước 1 — Nhìn ra xa ngoài cửa sổ (~6m)</p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        Thư giãn cơ điều tiết theo quy tắc 20-20-20
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={settings.lookAwayEnabled}
                      onChange={(checked) => void patchSettings({ lookAwayEnabled: checked })}
                      label="Bật Bước 1 Nhìn ra xa"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <label htmlFor="look-away-sec" className="text-xs font-semibold">
                      Thời lượng:
                    </label>
                    <input
                      id="look-away-sec"
                      type="range"
                      min={10}
                      max={60}
                      step={5}
                      disabled={!settings.lookAwayEnabled}
                      value={settings.lookAwaySeconds}
                      onChange={(e) =>
                        void patchSettings({ lookAwaySeconds: Number(e.target.value) })
                      }
                      className="flex-1 cursor-pointer accent-[var(--er-primary)] disabled:opacity-40"
                    />
                    <span className="font-mono-timer w-10 text-right text-xs font-bold">
                      {settings.lookAwaySeconds}s
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-2xl border border-[var(--er-outline-variant)] bg-[var(--er-surface)] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold">Bước 2 — Tập tất cả bài đã chọn</p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        Mỗi lần nghỉ sẽ chạy{' '}
                        {settings.randomizeExercises ? 'ngẫu nhiên' : 'lần lượt'} toàn bộ các bài
                        bạn tick chọn bên dưới ({orderedScheduledExercises.length} bài ×{' '}
                        {settings.exerciseSeconds}s ={' '}
                        {orderedScheduledExercises.length * settings.exerciseSeconds}s)
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={settings.exerciseEnabled}
                      onChange={(checked) => void patchSettings({ exerciseEnabled: checked })}
                      label="Bật Bước 2 Tập mắt"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <label htmlFor="exercise-sec" className="text-xs font-semibold">
                      Thời lượng mỗi bài:
                    </label>
                    <input
                      id="exercise-sec"
                      type="range"
                      min={10}
                      max={60}
                      step={1}
                      disabled={!settings.exerciseEnabled}
                      value={settings.exerciseSeconds}
                      onChange={(e) =>
                        void patchSettings({ exerciseSeconds: Number(e.target.value) })
                      }
                      className="flex-1 cursor-pointer accent-[var(--er-primary)] disabled:opacity-40"
                    />
                    <span className="font-mono-timer w-10 text-right text-xs font-bold">
                      {settings.exerciseSeconds}s
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {EXERCISE_ORDER.map((id) => {
                      const active = settings.enabledExercises.includes(id)
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={!settings.exerciseEnabled}
                          aria-pressed={active}
                          onClick={() => toggleScheduledExercise(id)}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-40 ${
                            active
                              ? 'border-[var(--er-primary)] bg-[var(--er-secondary-container)] text-[var(--er-on-secondary-container)]'
                              : 'border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] text-[var(--er-on-surface-variant)]'
                          }`}
                        >
                          <ExerciseMiniIcon exerciseId={id} className="h-3.5 w-3.5 shrink-0" />
                          <span>{EXERCISES[id].label}</span>
                        </button>
                      )
                    })}
                  </div>

                  <label
                    className={`inline-flex w-fit items-center gap-2 rounded-full border border-[var(--er-outline-variant)]/80 bg-[var(--er-surface-lowest)] px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      settings.exerciseEnabled
                        ? 'cursor-pointer text-[var(--er-on-surface)] hover:bg-[var(--er-surface-container)]'
                        : 'cursor-not-allowed text-[var(--er-on-surface-variant)] opacity-45'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!settings.exerciseEnabled}
                      checked={settings.randomizeExercises}
                      onChange={(e) =>
                        void patchSettings({ randomizeExercises: e.target.checked })
                      }
                      className="h-3.5 w-3.5 cursor-pointer rounded accent-[var(--er-primary)] disabled:cursor-not-allowed"
                    />
                    <Shuffle className="h-3.5 w-3.5 shrink-0 text-[var(--er-primary)]" />
                    <span>Tập ngẫu nhiên</span>
                  </label>

                  {/* Animation Speed Selector (0.5x..2x — Motion speed only, NOT duration) */}
                  <div className="flex flex-col gap-2 border-t border-[var(--er-outline-variant)]/50 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                        <Gauge className="h-4 w-4 text-[var(--er-primary)]" />
                        <span>Tốc độ hoạt ảnh bài tập</span>
                      </span>
                      <span className="text-[11px] text-[var(--er-on-surface-variant)]">
                        Chỉ đổi tốc độ chuyển động mắt, giữ nguyên thời lượng
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ANIMATION_SPEEDS.map((spd: AnimationSpeed) => {
                        const active = settings.animationSpeed === spd
                        return (
                          <button
                            key={spd}
                            type="button"
                            aria-pressed={active}
                            onClick={() => void patchSettings({ animationSpeed: spd })}
                            className={`rounded-full px-4 py-1.5 font-mono-timer text-xs font-bold transition-colors ${
                              active
                                ? 'bg-[var(--er-primary)] text-[var(--er-on-primary)]'
                                : 'bg-[var(--er-surface-container)] text-[var(--er-on-surface)] hover:bg-[var(--er-surface-high)]'
                            }`}
                          >
                            {spd}x
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* Guide Marker Icon Picker (Facebook / run.vn icons — Dashboard UI ONLY) */}
              <section className="flex flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-headline inline-flex items-center gap-2 text-lg font-extrabold">
                      <Sparkles className="h-4 w-4 text-[var(--er-primary)]" />
                      <span>Biểu tượng dẫn đường trên quỹ đạo</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--er-on-surface-variant)]">
                      Thay chấm sáng dẫn mắt bằng icon kiểu Facebook / run.vn (giữ kích thước gọn gàng tương đương)
                    </p>
                  </div>
                  <div
                    data-testid="active-guide-marker"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--er-outline-variant)] bg-[#131d1b] text-xl"
                    title="Xem trước chấm dẫn đường"
                  >
                    {settings.guideMarker === 'dot' ? (
                      <span
                        className="h-4 w-4 rounded-full shadow-[0_0_10px_#FFB872]"
                        style={{ backgroundColor: activePalette.eyeWarm }}
                      />
                    ) : (
                      <span>{settings.guideMarker}</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
                  {GUIDE_ICON_PRESETS.map((preset) => {
                    const selected = settings.guideMarker === preset.value
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        aria-label={`Chọn biểu tượng dẫn đường ${preset.label}`}
                        aria-pressed={selected}
                        title={preset.label}
                        onClick={() => void patchSettings({ guideMarker: preset.value })}
                        className={`flex h-10 items-center justify-center rounded-xl border text-lg transition-all ${
                          selected
                            ? 'border-[var(--er-primary)] bg-[var(--er-secondary-container)] ring-2 ring-[var(--er-primary)]/25'
                            : 'border-[var(--er-outline-variant)] bg-[var(--er-surface)] hover:bg-[var(--er-surface-container)]'
                        }`}
                      >
                        {preset.value === 'dot' ? (
                          <span
                            className="h-3.5 w-3.5 rounded-full"
                            style={{ backgroundColor: activePalette.eyeWarm }}
                          />
                        ) : (
                          <span>{preset.value}</span>
                        )}
                      </button>
                    )
                  })}
                </div>

                {/* Custom paste box for any icon from run.vn */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--er-outline-variant)]/55 pt-3">
                  <input
                    type="text"
                    aria-label="Dán icon từ run.vn"
                    placeholder="Dán bất kỳ icon nào copy từ run.vn (vd: 🦄, 🌻, 🎮)..."
                    value={customEmojiDraft}
                    onChange={(e) => setCustomEmojiDraft(e.target.value)}
                    className="min-w-[240px] flex-1 rounded-xl border border-[var(--er-outline-variant)] bg-[var(--er-surface)] px-3.5 py-2 text-xs font-medium text-[var(--er-on-surface)] focus:border-[var(--er-primary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={customEmojiDraft.trim().length === 0}
                    onClick={handleApplyCustomEmoji}
                    className="rounded-full bg-[var(--er-primary)] px-4 py-2 text-xs font-bold text-[var(--er-on-primary)] transition-opacity hover:opacity-92 disabled:opacity-45"
                  >
                    Dùng icon này
                  </button>
                </div>
              </section>
            </>
          )}

          {/* TAB 3: CUSTOM MUSIC, 5 THEMES & SYSTEM */}
          {activeTab === 'background' && (
            <>
              {/* 5 Color Themes Picker */}
              <section className="flex flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <div>
                  <h2 className="font-headline text-xl font-extrabold">5 Bảng màu dịu mắt</h2>
                  <p className="mt-0.5 text-xs text-[var(--er-on-surface-variant)]">
                    Đồng bộ toàn bộ giao diện, khung thông báo góc phải, màu mống mắt và đường quỹ đạo
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {THEME_ORDER.map((id: ThemeId) => {
                    const t = THEMES[id]
                    const active = settings.theme === id
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => void patchSettings({ theme: id })}
                        className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-left transition-all ${
                          active
                            ? 'border-[var(--er-primary)] bg-[var(--er-secondary-container)] ring-2 ring-[var(--er-primary)]/25'
                            : 'border-[var(--er-outline-variant)] bg-[var(--er-surface)] hover:bg-[var(--er-surface-container)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            {t.previewSwatches.map((hex, i) => (
                              <span
                                key={i}
                                className="h-5 w-5 rounded-full border border-black/15"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          {active && <Check className="h-4 w-4 text-[var(--er-primary)]" />}
                        </div>
                        <div>
                          <p className="text-sm font-bold leading-tight">{t.name}</p>
                          <p className="mt-0.5 text-[11px] text-[var(--er-on-surface-variant)]">
                            {t.subtitle}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </section>

              {/* Custom Break Music Upload + 30s Trimmer + Multi-select Random */}
              <section className="flex flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-headline inline-flex items-center gap-2 text-xl font-extrabold">
                      <Music className="h-5 w-5 text-[var(--er-primary)]" />
                      <span>Nhạc báo nghỉ (cắt tối đa 30s)</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--er-on-surface-variant)]">
                      Chọn 1 bài để phát cố định hoặc tick nhiều bài để hệ thống chọn random. Bỏ chọn hết sẽ dùng chuông mặc định.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handlePickAudio()}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--er-primary)] px-4 py-2 text-xs font-bold text-[var(--er-on-primary)] transition-opacity hover:opacity-92"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Tải nhạc lên</span>
                  </button>
                </div>

                {settings.customSounds.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--er-outline-variant)] bg-[var(--er-surface)] px-4 py-5 text-center text-xs text-[var(--er-on-surface-variant)]">
                    Chưa có bài nhạc nào. Bấm <strong>Tải nhạc lên</strong> (.mp3, .wav, .ogg, .m4a), chọn đoạn 30s hay nhất để cắt và lưu offline!
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {settings.customSounds.map((sound) => {
                      const checked = settings.selectedSoundIds.includes(sound.id)
                      const playing = playingSoundId === sound.id
                      return (
                        <div
                          key={sound.id}
                          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 transition-colors ${
                            checked
                              ? 'border-[var(--er-primary)] bg-[var(--er-secondary-container)]/65'
                              : 'border-[var(--er-outline-variant)] bg-[var(--er-surface)]'
                          }`}
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelectedSound(sound.id)}
                              className="h-4 w-4 cursor-pointer accent-[var(--er-primary)]"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold">{sound.name}</p>
                              <p className="font-mono-timer text-[11px] text-[var(--er-on-surface-variant)]">
                                {sound.durationSeconds.toFixed(1)}s
                              </p>
                            </div>
                          </label>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={playing ? `Dừng nghe ${sound.name}` : `Nghe thử ${sound.name}`}
                              onClick={() => void handlePreviewCustomSound(sound.id)}
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--er-surface-container)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--er-surface-high)]"
                            >
                              {playing ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                              <span>{playing ? 'Dừng' : 'Nghe'}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Xóa bài ${sound.name}`}
                              onClick={() => void handleDeleteCustomSound(sound.id)}
                              className="rounded-full p-1.5 text-[var(--er-error)] hover:bg-[var(--er-error-container)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--er-outline-variant)]/55 pt-3">
                  <span className="text-xs font-semibold text-[var(--er-on-surface-variant)]">
                    Chuông mặc định:
                  </span>
                  <button
                    type="button"
                    onClick={() => playSoundCue('break-start', true, settings.soundVolume)}
                    className="rounded-full bg-[var(--er-surface-container)] px-3.5 py-1.5 text-xs font-semibold hover:bg-[var(--er-surface-high)]"
                  >
                    Chuông báo nghỉ
                  </button>
                  <button
                    type="button"
                    onClick={() => playSoundCue('look-away-done', true, settings.soundVolume)}
                    className="rounded-full bg-[var(--er-surface-container)] px-3.5 py-1.5 text-xs font-semibold hover:bg-[var(--er-surface-high)]"
                  >
                    Tiếng ting hết 20s
                  </button>
                  <button
                    type="button"
                    onClick={() => playSoundCue('break-complete', true, settings.soundVolume)}
                    className="rounded-full bg-[var(--er-surface-container)] px-3.5 py-1.5 text-xs font-semibold hover:bg-[var(--er-surface-high)]"
                  >
                    Chuông hoàn thành
                  </button>
                </div>
              </section>

              {/* Idle Threshold, Reset & Uninstall */}
              <section className="flex flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <h2 className="font-headline text-xl font-extrabold">Hệ thống & Gỡ cài đặt</h2>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="idle-threshold" className="text-sm font-semibold">
                      Ngưỡng nhận diện rời máy (không thao tác)
                    </label>
                    <span className="font-mono-timer text-sm font-bold text-[var(--er-primary)]">
                      {settings.idleThresholdMinutes} phút
                    </span>
                  </div>
                  <input
                    id="idle-threshold"
                    type="range"
                    min={1}
                    max={30}
                    disabled={!settings.autoPauseOnIdle}
                    value={settings.idleThresholdMinutes}
                    onChange={(e) =>
                      void patchSettings({ idleThresholdMinutes: Number(e.target.value) })
                    }
                    className="w-full cursor-pointer accent-[var(--er-primary)] disabled:opacity-40"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-[var(--er-outline-variant)]/60 pt-4">
                  <div>
                    <p className="text-sm font-semibold">Khôi phục cài đặt gốc</p>
                    <p className="text-xs text-[var(--er-on-surface-variant)]">
                      Đặt lại bộ đếm, bài tập, theme & công tắc về mặc định (vẫn giữ thư viện nhạc đã tải)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleResetDefaults()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--er-outline-variant)] bg-[var(--er-surface-container)] px-4 py-2 text-xs font-semibold hover:bg-[var(--er-surface-high)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Đặt lại mặc định</span>
                  </button>
                </div>

                <div className="flex flex-col gap-3 border-t border-[var(--er-outline-variant)]/60 pt-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[var(--er-error)]">
                        Gỡ cài đặt Eye Rescue
                      </p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        Tự tắt khởi động cùng Windows, dọn sạch cấu hình + nhạc đã tải và mở trình gỡ cài đặt
                      </p>
                    </div>
                    {!confirmingUninstall && (
                      <button
                        type="button"
                        onClick={() => {
                          setUninstallStatus(null)
                          setConfirmingUninstall(true)
                        }}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--er-error)]/40 bg-[var(--er-error-container)] px-4 py-2 text-xs font-semibold text-[var(--er-on-error-container)] transition-opacity hover:opacity-90"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Gỡ cài đặt</span>
                      </button>
                    )}
                  </div>

                  {confirmingUninstall && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--er-error)]/40 bg-[var(--er-error-container)]/70 px-4 py-3">
                      <span className="text-xs font-semibold text-[var(--er-on-error-container)]">
                        Xác nhận tắt khởi động cùng Windows, xóa cài đặt và gỡ Eye Rescue?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmingUninstall(false)}
                          className="rounded-full bg-[var(--er-surface-lowest)] px-3.5 py-1.5 text-xs font-semibold text-[var(--er-on-surface)] hover:bg-[var(--er-surface-container)]"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleConfirmUninstall()}
                          className="rounded-full bg-[var(--er-error)] px-4 py-1.5 text-xs font-bold text-white hover:opacity-90"
                        >
                          Xác nhận gỡ cài đặt
                        </button>
                      </div>
                    </div>
                  )}

                  {uninstallStatus && (
                    <p role="status" className="text-xs font-semibold text-[var(--er-primary)]">
                      {uninstallStatus}
                    </p>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      {/* Audio Trimmer Modal */}
      {pendingAudioFile && (
        <AudioTrimmerModal
          pickedFile={pendingAudioFile}
          volume={settings.soundVolume}
          onCancel={() => setPendingAudioFile(null)}
          onSave={handleSaveTrimmedSound}
        />
      )}
    </div>
  )
}
