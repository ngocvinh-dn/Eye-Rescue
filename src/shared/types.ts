export type ExerciseId =
  | 'circle'
  | 'horizontal'
  | 'vertical'
  | 'figure8'
  | 'zigzag'
  | 'spiral'

export type ThemeId = 'sage' | 'pine' | 'sunset' | 'lavender' | 'ocean'

export type DashboardTabId = 'overview' | 'timer' | 'background'

export type AnimationSpeed = 0.5 | 0.75 | 1 | 1.5 | 2

export type TimerPhase =
  | 'running'
  | 'paused'
  | 'idle_paused'
  | 'deferred_fullscreen'
  | 'prompt_waiting'
  | 'pre_break'
  | 'break_active'

export type BreakMode = 'scheduled' | 'custom'

export type SkipReason = 'hold_skip' | 'emergency' | 'custom_stop'

export interface CustomSoundEntry {
  id: string
  name: string
  fileName: string
  durationSeconds: number
  createdAt: string
}

export interface AppSettings {
  schemaVersion: 2
  workIntervalMinutes: number
  preBreakWarningSeconds: number
  introMessageSeconds: number
  lookAwayEnabled: boolean
  lookAwaySeconds: number
  exerciseEnabled: boolean
  exerciseSeconds: number
  enabledExercises: ExerciseId[]
  randomizeExercises: boolean
  animationSpeed: AnimationSpeed
  guideMarker: string // 'dot' or a single emoji/icon grapheme
  lastExerciseIndex: number
  lastQuoteIndex: number
  strictMode: boolean
  snoozeMinutes: number
  autoPauseOnIdle: boolean
  idleThresholdMinutes: number
  deferOnFullscreenApp: boolean
  soundEnabled: boolean
  soundVolume: number
  customSounds: CustomSoundEntry[]
  selectedSoundIds: string[]
  lastSoundId: string | null
  launchAtStartup: boolean
  theme: ThemeId
}

export interface PromptState {
  quote: string
  strictMode: boolean
  countdownSeconds: number | null
  soundId: string | null
  soundEnabled: boolean
  soundVolume: number
  snoozeMinutes: number
  startedAt: number
}

export interface TimerSnapshot {
  phase: TimerPhase
  remainingSeconds: number
  totalCycleSeconds: number
  preBreakSecondsLeft: number | null
  nextExerciseId: ExerciseId
  prompt: PromptState | null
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
  animationSpeed: AnimationSpeed
  guideMarker: string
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

export interface PickedAudioFile {
  name: string
  mimeType: string
  base64Data: string
}

export interface SaveTrimmedSoundInput {
  name: string
  durationSeconds: number
  wavBase64: string
}

export interface EyeRescueApi {
  getState: () => Promise<IpcResult<AppStatePayload>>
  updateSettings: (patch: Partial<AppSettings>) => Promise<IpcResult<AppSettings>>
  resetSettings: () => Promise<IpcResult<AppSettings>>
  pauseTimer: () => Promise<IpcResult<TimerSnapshot>>
  resumeTimer: () => Promise<IpcResult<TimerSnapshot>>
  snoozeTimer: (minutes?: number) => Promise<IpcResult<TimerSnapshot>>
  dismissPrompt: () => Promise<IpcResult<TimerSnapshot>>
  acceptPromptBreak: () => Promise<IpcResult<BreakSession>>
  openPromptNow: () => Promise<IpcResult<TimerSnapshot>>
  startBreakNow: () => Promise<IpcResult<BreakSession>>
  startCustomExercises: (exercises: ExerciseId[]) => Promise<IpcResult<BreakSession>>
  skipBreak: (reason: SkipReason) => Promise<IpcResult<TimerSnapshot>>
  completeBreak: (sessionId: string) => Promise<IpcResult<TimerSnapshot>>
  minimizeToTray: () => Promise<IpcResult<void>>
  openDashboard: (tab?: DashboardTabId) => Promise<IpcResult<void>>
  setToastExpanded: (expanded: boolean) => Promise<IpcResult<void>>
  uninstallApp: () => Promise<IpcResult<UninstallResult>>
  pickAudioFile: () => Promise<IpcResult<PickedAudioFile | null>>
  saveTrimmedSound: (input: SaveTrimmedSoundInput) => Promise<IpcResult<AppSettings>>
  deleteCustomSound: (soundId: string) => Promise<IpcResult<AppSettings>>
  readCustomSoundDataUrl: (soundId: string) => Promise<IpcResult<string>>
  onTimerTick: (listener: (snapshot: TimerSnapshot) => void) => () => void
  onSettingsChanged: (listener: (settings: AppSettings) => void) => () => void
  onBreakSessionChanged: (listener: (session: BreakSession | null) => void) => () => void
  onNavigateTab: (listener: (tab: DashboardTabId) => void) => () => void
}
