export type ExerciseId =
  | 'circle'
  | 'horizontal'
  | 'vertical'
  | 'figure8'
  | 'zigzag'
  | 'spiral'

export type ThemeMode = 'light' | 'dark' | 'system'

export type TimerPhase =
  | 'running'
  | 'paused'
  | 'idle_paused'
  | 'deferred_fullscreen'
  | 'pre_break'
  | 'break_active'

export type BreakMode = 'scheduled' | 'custom'

export type SkipReason = 'hold_skip' | 'emergency' | 'custom_stop'

export interface AppSettings {
  schemaVersion: 1
  workIntervalMinutes: number
  preBreakWarningSeconds: number
  introMessageSeconds: number
  lookAwayEnabled: boolean
  lookAwaySeconds: number
  exerciseEnabled: boolean
  exerciseSeconds: number
  enabledExercises: ExerciseId[]
  lastExerciseIndex: number
  lastQuoteIndex: number
  strictMode: boolean
  snoozeMinutes: number
  autoPauseOnIdle: boolean
  idleThresholdMinutes: number
  deferOnFullscreenApp: boolean
  soundEnabled: boolean
  soundVolume: number
  launchAtStartup: boolean
  theme: ThemeMode
}

export interface TimerSnapshot {
  phase: TimerPhase
  remainingSeconds: number
  totalCycleSeconds: number
  preBreakSecondsLeft: number | null
  nextExerciseId: ExerciseId
  updatedAt: number
}

export interface BreakSession {
  sessionId: string
  mode: BreakMode
  strictMode: boolean
  quote: string
  introSeconds: number
  lookAwayEnabled: boolean
  lookAwaySeconds: number
  exercises: ExerciseId[]
  exerciseSeconds: number
  snoozeMinutes: number
  soundEnabled: boolean
  soundVolume: number
  startedAt: number
}

export interface AppStatePayload {
  settings: AppSettings
  timer: TimerSnapshot
  breakSession: BreakSession | null
  settingsRecovered: boolean
}

export type IpcErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_STATE'
  | 'STORAGE_ERROR'
  | 'OS_INTEGRATION_ERROR'
  | 'INTERNAL_ERROR'

export interface IpcError {
  code: IpcErrorCode
  message: string
  field?: string
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcError }

export interface ExerciseMetadata {
  id: ExerciseId
  label: string
  badgeTitle: string
  instruction: string
  hasReverseHalf: boolean
}

export interface TrajectoryPoint {
  nx: number
  ny: number
  reversed: boolean
}

export interface UninstallResult {
  mode: 'nsis_launched' | 'portable_cleaned' | 'dev_cleanup'
}

export interface EyeRescueApi {
  getState: () => Promise<IpcResult<AppStatePayload>>
  updateSettings: (patch: Partial<AppSettings>) => Promise<IpcResult<AppSettings>>
  resetSettings: () => Promise<IpcResult<AppSettings>>
  pauseTimer: () => Promise<IpcResult<TimerSnapshot>>
  resumeTimer: () => Promise<IpcResult<TimerSnapshot>>
  snoozeTimer: (minutes?: number) => Promise<IpcResult<TimerSnapshot>>
  startBreakNow: () => Promise<IpcResult<BreakSession>>
  startCustomExercises: (exercises: ExerciseId[]) => Promise<IpcResult<BreakSession>>
  skipBreak: (reason: SkipReason) => Promise<IpcResult<TimerSnapshot>>
  completeBreak: (sessionId: string) => Promise<IpcResult<TimerSnapshot>>
  minimizeToTray: () => Promise<IpcResult<void>>
  uninstallApp: () => Promise<IpcResult<UninstallResult>>
  onTimerTick: (listener: (snapshot: TimerSnapshot) => void) => () => void
  onSettingsChanged: (listener: (settings: AppSettings) => void) => () => void
  onBreakSessionChanged: (listener: (session: BreakSession | null) => void) => () => void
}
