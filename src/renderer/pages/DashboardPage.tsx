import { useMemo, useState } from 'react'
import {
  AlarmClock,
  AlertTriangle,
  Eye,
  LayoutGrid,
  Moon,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Timer,
  Trash2,
  Volume2,
  X
} from 'lucide-react'
import { EXERCISE_ORDER, EXERCISES } from '@shared/constants'
import type { AppSettings, ExerciseId, ThemeMode, TimerSnapshot } from '@shared/types'
import { ExerciseMiniIcon } from '../components/ExerciseMiniIcon'
import { ToggleSwitch } from '../components/ToggleSwitch'
import { playSoundCue } from '../utils/audioSynth'

type TabId = 'overview' | 'timer' | 'background'

interface DashboardPageProps {
  settings: AppSettings | null
  timer: TimerSnapshot | null
  settingsRecovered: boolean
  resolvedDark: boolean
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
    case 'paused':
      return 'Bộ đếm đang tạm dừng'
    case 'idle_paused':
      return 'Đang tạm dừng vì bạn rời máy — tự reset khi quay lại'
    case 'deferred_fullscreen':
      return 'Đang tự hoãn vì có ứng dụng toàn màn hình'
    case 'pre_break':
      return `Sắp nghỉ mắt sau ${timer.preBreakSecondsLeft ?? 0} giây`
    case 'break_active':
      return 'Đang trong phiên nghỉ mắt'
  }
}

export function DashboardPage({
  settings,
  timer,
  settingsRecovered,
  resolvedDark,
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

  function toggleRotationExercise(id: ExerciseId): void {
    if (!settings) return
    const exists = settings.enabledExercises.includes(id)
    const nextList = exists
      ? settings.enabledExercises.filter((item) => item !== id)
      : EXERCISE_ORDER.filter((item) => item === id || settings.enabledExercises.includes(item))
    void patchSettings({ enabledExercises: nextList })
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
      setUninstallStatus('Đã tắt khởi động cùng Windows & dọn cấu hình. Đang mở thư mục chứa file .exe...')
    } else {
      setUninstallStatus('Đã tắt khởi động cùng Windows và dọn sạch dữ liệu cấu hình.')
    }
  }

  function handleQuickThemeSwitch(nextDark: boolean): void {
    const nextTheme: ThemeMode = nextDark ? 'dark' : 'light'
    void patchSettings({ theme: nextTheme })
  }

  const isPaused = timer.phase === 'paused'

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--er-surface)] text-[var(--er-on-surface)]">
      {/* Left Navigation Sidebar */}
      <aside className="flex w-[236px] shrink-0 flex-col justify-between border-r border-[var(--er-outline-variant)] bg-[var(--er-surface-low)] p-4">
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
                <circle cx="18" cy="13" r="5.5" fill="#2A7B68" />
                <circle cx="18" cy="13" r="2.6" fill="#0D1514" />
                <circle cx="16.4" cy="11.4" r="1.2" fill="#FFFFFF" />
              </svg>
            </div>
            <div>
              <h1 className="font-headline text-lg font-extrabold leading-tight">Eye Rescue</h1>
              <p className="text-xs font-medium text-[var(--er-on-surface-variant)]">
                Offline • Tray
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
              <span>Chạy ngầm & Giao diện</span>
            </button>
          </nav>
        </div>

        {/* Sidebar Footer: Light/Dark Switch */}
        <div className="flex flex-col gap-2 border-t border-[var(--er-outline-variant)] pt-3">
          <div className="flex items-center justify-between rounded-2xl bg-[var(--er-surface-container)] px-3 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--er-on-surface)]">
              {resolvedDark ? (
                <Moon className="h-4 w-4 text-[var(--er-primary)]" />
              ) : (
                <Sun className="h-4 w-4 text-[var(--er-primary)]" />
              )}
              <span>{resolvedDark ? 'Giao diện Tối' : 'Giao diện Sáng'}</span>
            </div>
            <ToggleSwitch
              checked={resolvedDark}
              onChange={handleQuickThemeSwitch}
              label="Chuyển đổi giao diện Sáng / Tối"
            />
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
          {/* Corrupt JSON Recovery Banner */}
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

          {/* Inline Validation Error Banner */}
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
              {/* Hero Live Timer Card */}
              <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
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
                  <div className="mt-2 flex items-baseline gap-3">
                    <span
                      data-testid="dashboard-timer"
                      className="font-mono-timer text-5xl font-bold tracking-tight text-[var(--er-primary)]"
                    >
                      {formatClock(timer.remainingSeconds)}
                    </span>
                    <span className="text-xs font-medium text-[var(--er-on-surface-variant)]">
                      Bài kế tiếp: {EXERCISES[timer.nextExerciseId].label}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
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
              </section>

              {/* Deep Practice Card: Tập đủ 6 bài + Custom Chips */}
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

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-[var(--er-on-surface-variant)]">
                    {orderedSelectedDeep.length === 0
                      ? 'Chọn ít nhất 1 bài để bắt đầu'
                      : `Đã chọn ${orderedSelectedDeep.length} bài tập`}
                  </span>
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

              {/* Smart Background Controls Card */}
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
                        Khóa nút Hoãn và Bỏ qua khi đến giờ nghỉ định kỳ (thoát khẩn: Ctrl+Shift+Alt+E)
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
                      <p className="text-sm font-semibold">Âm thanh nhắc</p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        Chuông dịu khi đến giờ nghỉ, tiếng ting hết 20s nhìn xa và khi hoàn thành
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

          {/* TAB 2: TIMER & EXERCISES */}
          {activeTab === 'timer' && (
            <>
              <section className="flex flex-col gap-5 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-xl font-extrabold">Tùy chỉnh bộ đếm</h2>
                  <span className="text-xs font-medium text-[var(--er-primary)]">
                    {saveToast ?? 'Tự động lưu'}
                  </span>
                </div>

                {/* Work Interval */}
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

                {/* Pre-break warning & Snooze */}
                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div className="flex flex-col gap-1.5 rounded-2xl bg-[var(--er-surface)] p-4">
                    <div className="flex items-center justify-between">
                      <label htmlFor="pre-break-sec" className="text-sm font-semibold">
                        Cảnh báo trước khi nghỉ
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

              {/* Step 1 & Step 2 Controls */}
              <section className="flex flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <h2 className="font-headline text-xl font-extrabold">Các bước trong mỗi phiên nghỉ</h2>

                {/* Step 1: Look away */}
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

                {/* Step 2: Eye exercise */}
                <div className="flex flex-col gap-3 rounded-2xl border border-[var(--er-outline-variant)] bg-[var(--er-surface)] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold">Bước 2 — Tập mắt theo con mắt khổng lồ</p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        Luân phiên thông minh 1 bài mỗi phiên nghỉ trong danh sách đã bật bên dưới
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
                      min={15}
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
                          onClick={() => toggleRotationExercise(id)}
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
                </div>
              </section>
            </>
          )}

          {/* TAB 3: BACKGROUND & APPEARANCE */}
          {activeTab === 'background' && (
            <>
              <section className="flex flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <h2 className="font-headline text-xl font-extrabold">Giao diện & Âm thanh</h2>

                <div className="flex flex-col gap-2">
                  <p className="text-sm font-semibold">Chế độ màu cửa sổ Dashboard</p>
                  <p className="text-xs text-[var(--er-on-surface-variant)]">
                    Lưu ý: Màn hình Overlay nghỉ mắt luôn giữ tông tối dịu để bảo vệ mắt khỏi chói sáng.
                  </p>
                  <div className="flex gap-2.5 pt-1">
                    {(
                      [
                        ['light', 'Sáng dịu mắt'],
                        ['dark', 'Tối êm mắt'],
                        ['system', 'Theo Windows']
                      ] as const
                    ).map(([mode, text]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => void patchSettings({ theme: mode })}
                        className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                          settings.theme === mode
                            ? 'bg-[var(--er-primary)] text-[var(--er-on-primary)]'
                            : 'bg-[var(--er-surface-container)] text-[var(--er-on-surface)] hover:bg-[var(--er-surface-high)]'
                        }`}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-t border-[var(--er-outline-variant)]/60 pt-4">
                  <p className="text-sm font-semibold">Nghe thử bộ âm thanh nhắc (100% offline)</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => playSoundCue('break-start', true, settings.soundVolume)}
                      className="rounded-full bg-[var(--er-surface-container)] px-4 py-2 text-xs font-semibold hover:bg-[var(--er-surface-high)]"
                    >
                      Chuông bắt đầu nghỉ
                    </button>
                    <button
                      type="button"
                      onClick={() => playSoundCue('look-away-done', true, settings.soundVolume)}
                      className="rounded-full bg-[var(--er-surface-container)] px-4 py-2 text-xs font-semibold hover:bg-[var(--er-surface-high)]"
                    >
                      Tiếng ting hết 20s
                    </button>
                    <button
                      type="button"
                      onClick={() => playSoundCue('break-complete', true, settings.soundVolume)}
                      className="rounded-full bg-[var(--er-surface-container)] px-4 py-2 text-xs font-semibold hover:bg-[var(--er-surface-high)]"
                    >
                      Chuông hoàn thành
                    </button>
                  </div>
                </div>
              </section>

              <section className="flex flex-col gap-4 rounded-3xl border border-[var(--er-outline-variant)] bg-[var(--er-surface-lowest)] p-6">
                <h2 className="font-headline text-xl font-extrabold">Ngưỡng rời máy & Bảo vệ</h2>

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
                      Đặt lại toàn bộ bộ đếm, bài tập và công tắc chạy ngầm về mặc định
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

                {/* Uninstall Section with 2-step Confirmation */}
                <div className="flex flex-col gap-3 border-t border-[var(--er-outline-variant)]/60 pt-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[var(--er-error)]">
                        Gỡ cài đặt Eye Rescue
                      </p>
                      <p className="text-xs text-[var(--er-on-surface-variant)]">
                        Tự tắt khởi động cùng Windows, dọn sạch file cấu hình và mở trình gỡ cài đặt (hoặc thư mục chứa bản portable)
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
    </div>
  )
}
