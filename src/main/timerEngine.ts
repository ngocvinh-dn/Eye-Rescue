import { randomUUID } from 'crypto'
import { BREAK_QUOTES, EXERCISE_ORDER } from '@shared/constants'
import type {
  AppSettings,
  BreakSession,
  ExerciseId,
  IpcResult,
  SkipReason,
  TimerPhase,
  TimerSnapshot
} from '@shared/types'

export interface TimerEngineDeps {
  initialSettings: AppSettings
  now?: () => number
  checkFullscreen?: () => Promise<boolean>
  onSnapshot?: (snapshot: TimerSnapshot) => void
  onBreakSessionChanged?: (session: BreakSession | null) => void
  onPersistRotation?: (patch: Pick<AppSettings, 'lastQuoteIndex' | 'lastExerciseIndex'>) => void
}

const FULLSCREEN_RECHECK_INTERVAL_MS = 15_000
const FULLSCREEN_STABILITY_MS = 3_000
const WATCHDOG_GRACE_MS = 5_000

export class TimerEngine {
  private settings: AppSettings
  private readonly now: () => number
  private readonly checkFullscreen: () => Promise<boolean>
  private readonly onSnapshot?: (snapshot: TimerSnapshot) => void
  private readonly onBreakSessionChanged?: (session: BreakSession | null) => void
  private readonly onPersistRotation?: (
    patch: Pick<AppSettings, 'lastQuoteIndex' | 'lastExerciseIndex'>
  ) => void

  private phase: TimerPhase = 'running'
  private totalCycleSeconds: number
  private targetEndMs: number
  private pausedRemainingSeconds: number
  private activeSession: BreakSession | null = null
  private watchdogDeadlineMs: number | null = null

  private lastFullscreenCheckMs = 0
  private fullscreenClearSinceMs: number | null = null
  private isTicking = false

  constructor(deps: TimerEngineDeps) {
    this.settings = {
      ...deps.initialSettings,
      enabledExercises: [...deps.initialSettings.enabledExercises]
    }
    this.now = deps.now ?? (() => Date.now())
    this.checkFullscreen = deps.checkFullscreen ?? (async () => false)
    this.onSnapshot = deps.onSnapshot
    this.onBreakSessionChanged = deps.onBreakSessionChanged
    this.onPersistRotation = deps.onPersistRotation

    this.totalCycleSeconds = this.settings.workIntervalMinutes * 60
    this.pausedRemainingSeconds = this.totalCycleSeconds
    this.targetEndMs = this.now() + this.totalCycleSeconds * 1000
  }

  public getSnapshot(): TimerSnapshot {
    const remainingSeconds = this.computeRemainingSeconds()
    const preBreakSecondsLeft =
      this.phase === 'pre_break' ? Math.max(0, remainingSeconds) : null

    return {
      phase: this.phase,
      remainingSeconds,
      totalCycleSeconds: this.totalCycleSeconds,
      preBreakSecondsLeft,
      nextExerciseId: this.peekNextExerciseId(),
      updatedAt: this.now()
    }
  }

  public getActiveSession(): BreakSession | null {
    return this.activeSession ? { ...this.activeSession, exercises: [...this.activeSession.exercises] } : null
  }

  public applySettings(next: AppSettings): void {
    const prevInterval = this.settings.workIntervalMinutes
    this.settings = { ...next, enabledExercises: [...next.enabledExercises] }

    if (prevInterval !== next.workIntervalMinutes) {
      this.totalCycleSeconds = next.workIntervalMinutes * 60
      if (this.phase === 'running' || this.phase === 'pre_break') {
        this.resetCycleToRunning()
        return
      }
      if (this.phase === 'paused' || this.phase === 'idle_paused') {
        this.pausedRemainingSeconds = this.totalCycleSeconds
      }
    }

    if (!next.deferOnFullscreenApp && this.phase === 'deferred_fullscreen') {
      this.fullscreenClearSinceMs = null
      this.enterPreBreakOrBreak()
      return
    }

    if (!next.autoPauseOnIdle && this.phase === 'idle_paused') {
      this.resetCycleToRunning()
      return
    }

    this.emitSnapshot()
  }

  public async tick(): Promise<void> {
    if (this.isTicking) return
    this.isTicking = true
    try {
      const currentNow = this.now()

      if (this.phase === 'break_active') {
        if (this.watchdogDeadlineMs !== null && currentNow >= this.watchdogDeadlineMs) {
          // Watchdog auto-recovers a stuck renderer overlay.
          this.finishBreakSession()
        }
        return
      }

      if (this.phase === 'paused' || this.phase === 'idle_paused') {
        return
      }

      if (this.phase === 'deferred_fullscreen') {
        await this.handleDeferredFullscreenTick(currentNow)
        return
      }

      const remainingSeconds = this.computeRemainingSeconds()

      if (this.phase === 'running') {
        if (remainingSeconds <= this.settings.preBreakWarningSeconds) {
          if (this.settings.deferOnFullscreenApp) {
            const isFs = await this.safeCheckFullscreen()
            this.lastFullscreenCheckMs = currentNow
            if (isFs) {
              this.phase = 'deferred_fullscreen'
              this.fullscreenClearSinceMs = null
              this.emitSnapshot()
              return
            }
          }

          if (this.settings.preBreakWarningSeconds > 0 && remainingSeconds > 0) {
            this.phase = 'pre_break'
            this.emitSnapshot()
            return
          }

          this.startScheduledBreak()
          return
        }

        this.emitSnapshot()
        return
      }

      if (this.phase === 'pre_break') {
        if (remainingSeconds <= 0) {
          if (this.settings.deferOnFullscreenApp) {
            const isFs = await this.safeCheckFullscreen()
            this.lastFullscreenCheckMs = currentNow
            if (isFs) {
              this.phase = 'deferred_fullscreen'
              this.fullscreenClearSinceMs = null
              this.emitSnapshot()
              return
            }
          }
          this.startScheduledBreak()
          return
        }
        this.emitSnapshot()
      }
    } finally {
      this.isTicking = false
    }
  }

  public handleIdleSeconds(idleSeconds: number): void {
    if (!this.settings.autoPauseOnIdle) return
    if (this.phase === 'break_active' || this.phase === 'paused') return

    const thresholdSeconds = this.settings.idleThresholdMinutes * 60
    if (idleSeconds >= thresholdSeconds && this.phase !== 'idle_paused') {
      this.phase = 'idle_paused'
      this.pausedRemainingSeconds = this.totalCycleSeconds
      this.emitSnapshot()
      return
    }

    if (this.phase === 'idle_paused' && idleSeconds < 5) {
      this.resetCycleToRunning()
    }
  }

  public handleSystemLockOrSuspend(): void {
    if (!this.settings.autoPauseOnIdle) return
    if (this.phase === 'break_active') {
      this.finishBreakSession()
    }
    this.phase = 'idle_paused'
    this.pausedRemainingSeconds = this.totalCycleSeconds
    this.emitSnapshot()
  }

  public handleSystemUnlockOrResume(): void {
    if (this.phase === 'idle_paused') {
      this.resetCycleToRunning()
      return
    }
    // Even if autoPauseOnIdle is false, clamp negative drift after sleep.
    if (this.phase === 'running' && this.computeRemainingSeconds() < 0) {
      this.targetEndMs = this.now() + this.settings.preBreakWarningSeconds * 1000
      this.emitSnapshot()
    }
  }

  public pause(): IpcResult<TimerSnapshot> {
    if (this.phase === 'break_active') {
      return {
        ok: false,
        error: { code: 'INVALID_STATE', message: 'Không thể tạm dừng khi đang trong phiên nghỉ' }
      }
    }
    this.pausedRemainingSeconds = Math.max(1, this.computeRemainingSeconds())
    this.phase = 'paused'
    this.emitSnapshot()
    return { ok: true, data: this.getSnapshot() }
  }

  public resume(): IpcResult<TimerSnapshot> {
    if (this.phase !== 'paused' && this.phase !== 'idle_paused') {
      return { ok: true, data: this.getSnapshot() }
    }
    const seconds =
      this.phase === 'idle_paused'
        ? this.totalCycleSeconds
        : Math.max(1, this.pausedRemainingSeconds)
    this.phase = 'running'
    this.targetEndMs = this.now() + seconds * 1000
    this.emitSnapshot()
    return { ok: true, data: this.getSnapshot() }
  }

  public snooze(minutes?: number): IpcResult<TimerSnapshot> {
    if (
      this.phase === 'break_active' &&
      this.activeSession &&
      this.activeSession.mode === 'scheduled' &&
      this.activeSession.strictMode
    ) {
      return {
        ok: false,
        error: {
          code: 'INVALID_STATE',
          message: 'Chế độ Ép nghỉ đang bật nên không thể hoãn phiên nghỉ'
        }
      }
    }

    const snoozeMin = minutes ?? this.settings.snoozeMinutes
    if (this.activeSession) {
      this.activeSession = null
      this.watchdogDeadlineMs = null
      this.onBreakSessionChanged?.(null)
    }

    this.phase = 'running'
    this.totalCycleSeconds = snoozeMin * 60
    this.targetEndMs = this.now() + snoozeMin * 60 * 1000
    this.emitSnapshot()
    return { ok: true, data: this.getSnapshot() }
  }

  public startBreakNow(): IpcResult<BreakSession> {
    const session = this.startScheduledBreak()
    return { ok: true, data: session }
  }

  public startCustomExercises(exercises: ExerciseId[]): IpcResult<BreakSession> {
    if (exercises.length === 0) {
      return {
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'Chọn ít nhất 1 bài tập để bắt đầu' }
      }
    }

    const ordered = EXERCISE_ORDER.filter((id) => exercises.includes(id))
    const session: BreakSession = {
      sessionId: randomUUID(),
      mode: 'custom',
      strictMode: false,
      quote: BREAK_QUOTES[0],
      introSeconds: 0,
      lookAwayEnabled: false,
      lookAwaySeconds: 0,
      exercises: ordered,
      exerciseSeconds: this.settings.exerciseSeconds,
      snoozeMinutes: this.settings.snoozeMinutes,
      soundEnabled: this.settings.soundEnabled,
      soundVolume: this.settings.soundVolume,
      startedAt: this.now()
    }

    this.activateSession(session)
    return { ok: true, data: session }
  }

  public skipBreak(reason: SkipReason): IpcResult<TimerSnapshot> {
    if (this.phase !== 'break_active' || !this.activeSession) {
      return {
        ok: false,
        error: { code: 'INVALID_STATE', message: 'Hiện không có phiên nghỉ nào đang diễn ra' }
      }
    }

    if (
      reason === 'hold_skip' &&
      this.activeSession.mode === 'scheduled' &&
      this.activeSession.strictMode
    ) {
      return {
        ok: false,
        error: {
          code: 'INVALID_STATE',
          message: 'Chế độ Ép nghỉ đang bật, không thể bỏ qua bằng nút giữ'
        }
      }
    }

    this.finishBreakSession()
    return { ok: true, data: this.getSnapshot() }
  }

  public completeBreak(sessionId: string): IpcResult<TimerSnapshot> {
    if (this.phase !== 'break_active' || !this.activeSession) {
      return { ok: true, data: this.getSnapshot() }
    }
    if (this.activeSession.sessionId !== sessionId) {
      return {
        ok: false,
        error: { code: 'INVALID_STATE', message: 'Mã phiên nghỉ không khớp' }
      }
    }

    this.finishBreakSession()
    return { ok: true, data: this.getSnapshot() }
  }

  private async handleDeferredFullscreenTick(currentNow: number): Promise<void> {
    if (currentNow - this.lastFullscreenCheckMs < FULLSCREEN_RECHECK_INTERVAL_MS) {
      if (
        this.fullscreenClearSinceMs !== null &&
        currentNow - this.fullscreenClearSinceMs >= FULLSCREEN_STABILITY_MS
      ) {
        this.fullscreenClearSinceMs = null
        this.enterPreBreakOrBreak()
      }
      return
    }

    const isFs = await this.safeCheckFullscreen()
    this.lastFullscreenCheckMs = currentNow
    if (isFs) {
      this.fullscreenClearSinceMs = null
      this.emitSnapshot()
      return
    }

    if (this.fullscreenClearSinceMs === null) {
      this.fullscreenClearSinceMs = currentNow
      this.emitSnapshot()
    } else if (currentNow - this.fullscreenClearSinceMs >= FULLSCREEN_STABILITY_MS) {
      this.fullscreenClearSinceMs = null
      this.enterPreBreakOrBreak()
    }
  }

  private enterPreBreakOrBreak(): void {
    if (this.settings.preBreakWarningSeconds > 0) {
      this.phase = 'pre_break'
      this.targetEndMs = this.now() + this.settings.preBreakWarningSeconds * 1000
      this.emitSnapshot()
      return
    }
    this.startScheduledBreak()
  }

  private startScheduledBreak(): BreakSession {
    const nextQuoteIndex = (this.settings.lastQuoteIndex + 1) % BREAK_QUOTES.length
    const exercises: ExerciseId[] = []
    let nextExerciseIndex = this.settings.lastExerciseIndex

    if (this.settings.exerciseEnabled && this.settings.enabledExercises.length > 0) {
      const pool = this.settings.enabledExercises
      nextExerciseIndex = (this.settings.lastExerciseIndex + 1) % pool.length
      exercises.push(pool[nextExerciseIndex])
    }

    this.settings = {
      ...this.settings,
      lastQuoteIndex: nextQuoteIndex,
      lastExerciseIndex: nextExerciseIndex
    }
    this.onPersistRotation?.({
      lastQuoteIndex: nextQuoteIndex,
      lastExerciseIndex: nextExerciseIndex
    })

    const session: BreakSession = {
      sessionId: randomUUID(),
      mode: 'scheduled',
      strictMode: this.settings.strictMode,
      quote: BREAK_QUOTES[nextQuoteIndex],
      introSeconds: this.settings.introMessageSeconds,
      lookAwayEnabled: this.settings.lookAwayEnabled,
      lookAwaySeconds: this.settings.lookAwaySeconds,
      exercises,
      exerciseSeconds: this.settings.exerciseSeconds,
      snoozeMinutes: this.settings.snoozeMinutes,
      soundEnabled: this.settings.soundEnabled,
      soundVolume: this.settings.soundVolume,
      startedAt: this.now()
    }

    this.activateSession(session)
    return session
  }

  private activateSession(session: BreakSession): void {
    this.phase = 'break_active'
    this.activeSession = session

    const totalBreakSeconds =
      session.introSeconds +
      (session.lookAwayEnabled ? session.lookAwaySeconds : 0) +
      session.exercises.length * session.exerciseSeconds +
      2 // completion screen

    this.watchdogDeadlineMs = this.now() + totalBreakSeconds * 1000 + WATCHDOG_GRACE_MS
    this.onBreakSessionChanged?.(this.getActiveSession())
    this.emitSnapshot()
  }

  private finishBreakSession(): void {
    this.activeSession = null
    this.watchdogDeadlineMs = null
    this.onBreakSessionChanged?.(null)
    this.resetCycleToRunning()
  }

  private resetCycleToRunning(): void {
    this.phase = 'running'
    this.totalCycleSeconds = this.settings.workIntervalMinutes * 60
    this.pausedRemainingSeconds = this.totalCycleSeconds
    this.targetEndMs = this.now() + this.totalCycleSeconds * 1000
    this.fullscreenClearSinceMs = null
    this.emitSnapshot()
  }

  private computeRemainingSeconds(): number {
    if (this.phase === 'paused' || this.phase === 'idle_paused') {
      return this.pausedRemainingSeconds
    }
    if (this.phase === 'deferred_fullscreen' || this.phase === 'break_active') {
      return 0
    }
    return Math.max(0, Math.ceil((this.targetEndMs - this.now()) / 1000))
  }

  private peekNextExerciseId(): ExerciseId {
    const pool = this.settings.enabledExercises
    if (pool.length === 0) return EXERCISE_ORDER[0]
    const nextIdx = (this.settings.lastExerciseIndex + 1) % pool.length
    return pool[nextIdx]
  }

  private async safeCheckFullscreen(): Promise<boolean> {
    try {
      return await this.checkFullscreen()
    } catch {
      return false
    }
  }

  private emitSnapshot(): void {
    this.onSnapshot?.(this.getSnapshot())
  }
}
