import { randomUUID } from 'crypto'
import { BREAK_QUOTES, EXERCISE_ORDER } from '@shared/constants'
import type {
  AppSettings,
  BreakSession,
  ExerciseId,
  IpcResult,
  PromptState,
  SkipReason,
  TimerPhase,
  TimerSnapshot
} from '@shared/types'

export interface TimerEngineDeps {
  initialSettings: AppSettings
  now?: () => number
  random?: () => number
  checkFullscreen?: () => Promise<boolean>
  onSnapshot?: (snapshot: TimerSnapshot) => void
  onBreakSessionChanged?: (session: BreakSession | null) => void
  onPersistRotation?: (
    patch: Pick<AppSettings, 'lastQuoteIndex' | 'lastSoundId'>
  ) => void
}

const FULLSCREEN_RECHECK_INTERVAL_MS = 15_000
const FULLSCREEN_STABILITY_MS = 3_000
const WATCHDOG_GRACE_MS = 5_000

export class TimerEngine {
  private settings: AppSettings
  private readonly now: () => number
  private readonly random: () => number
  private readonly checkFullscreen: () => Promise<boolean>
  private readonly onSnapshot?: (snapshot: TimerSnapshot) => void
  private readonly onBreakSessionChanged?: (session: BreakSession | null) => void
  private readonly onPersistRotation?: (
    patch: Pick<AppSettings, 'lastQuoteIndex' | 'lastSoundId'>
  ) => void

  private phase: TimerPhase = 'running'
  private totalCycleSeconds: number
  private targetEndMs: number
  private pausedRemainingSeconds: number
  private activePrompt: PromptState | null = null
  private activeSession: BreakSession | null = null
  private watchdogDeadlineMs: number | null = null

  private lastFullscreenCheckMs = 0
  private fullscreenClearSinceMs: number | null = null
  private isTicking = false

  constructor(deps: TimerEngineDeps) {
    this.settings = this.cloneSettings(deps.initialSettings)
    this.now = deps.now ?? (() => Date.now())
    this.random = deps.random ?? (() => Math.random())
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

    const prompt: PromptState | null = this.activePrompt
      ? {
          ...this.activePrompt,
          countdownSeconds: preBreakSecondsLeft
        }
      : null

    return {
      phase: this.phase,
      remainingSeconds,
      totalCycleSeconds: this.totalCycleSeconds,
      preBreakSecondsLeft,
      nextExerciseId: this.peekFirstExerciseId(),
      prompt,
      updatedAt: this.now()
    }
  }

  public getActiveSession(): BreakSession | null {
    return this.activeSession
      ? { ...this.activeSession, exercises: [...this.activeSession.exercises] }
      : null
  }

  public applySettings(next: AppSettings): void {
    const prevInterval = this.settings.workIntervalMinutes
    const prevSpeed = this.settings.animationSpeed
    this.settings = this.cloneSettings(next)

    // Live-update animation speed when break overlay is open.
    if (this.activeSession && prevSpeed !== next.animationSpeed) {
      this.activeSession = {
        ...this.activeSession,
        animationSpeed: next.animationSpeed
      }
      this.onBreakSessionChanged?.(this.getActiveSession())
    }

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
      this.triggerDuePromptOrBreak()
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
          this.finishBreakSession()
        }
        return
      }

      if (this.phase === 'paused' || this.phase === 'idle_paused' || this.phase === 'prompt_waiting') {
        return
      }

      if (this.phase === 'deferred_fullscreen') {
        await this.handleDeferredFullscreenTick(currentNow)
        return
      }

      const remainingSeconds = this.computeRemainingSeconds()

      if (this.phase === 'running') {
        if (this.settings.strictMode) {
          // Strict Mode: warn at T-preBreakWarningSeconds, then auto-launch strict break at 0s.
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
              this.enterStrictPreBreak()
              return
            }

            this.startScheduledBreak()
            return
          }
        } else {
          // Normal Mode (v1.1.0): wait until cycle finishes (0s), then open bottom-right CSKH widget.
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
            this.enterPromptWaiting()
            return
          }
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
              this.activePrompt = null
              this.phase = 'deferred_fullscreen'
              this.fullscreenClearSinceMs = null
              this.emitSnapshot()
              return
            }
          }
          const quote = this.activePrompt?.quote
          this.startScheduledBreak(quote)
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
      this.activePrompt = null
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
    this.activePrompt = null
    this.phase = 'idle_paused'
    this.pausedRemainingSeconds = this.totalCycleSeconds
    this.emitSnapshot()
  }

  public handleSystemUnlockOrResume(): void {
    if (this.phase === 'idle_paused') {
      this.resetCycleToRunning()
      return
    }
    if (this.phase === 'running' && this.computeRemainingSeconds() < 0) {
      this.targetEndMs = this.now() + Math.max(1, this.settings.preBreakWarningSeconds) * 1000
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
    this.activePrompt = null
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
      (this.phase === 'break_active' &&
        this.activeSession &&
        this.activeSession.mode === 'scheduled' &&
        this.activeSession.strictMode) ||
      (this.phase === 'pre_break' && this.activePrompt?.strictMode)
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
    this.activePrompt = null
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

  /**
   * Dismisses the bottom-right CSKH break widget ("Bỏ qua") and starts a fresh work cycle.
   */
  public dismissPrompt(): IpcResult<TimerSnapshot> {
    if (this.phase === 'pre_break' && this.activePrompt?.strictMode) {
      return {
        ok: false,
        error: {
          code: 'INVALID_STATE',
          message: 'Chế độ Ép nghỉ đang bật nên không thể bỏ qua thông báo'
        }
      }
    }
    this.activePrompt = null
    this.resetCycleToRunning()
    return { ok: true, data: this.getSnapshot() }
  }

  /**
   * User clicked "Bắt đầu" on the bottom-right CSKH prompt widget -> enters Break Overlay
   * straight into Step 1 (Look Away 20s) without repeating an intro screen.
   */
  public acceptPromptBreak(): IpcResult<BreakSession> {
    const quote = this.activePrompt?.quote
    const session = this.startScheduledBreak(quote)
    return { ok: true, data: session }
  }

  /**
   * Manual trigger ("Nghỉ ngay" from Dashboard or System Tray).
   * Opens the CSKH corner widget in normal flow or launches break directly.
   */
  public startBreakNow(): IpcResult<BreakSession> {
    const session = this.startScheduledBreak()
    return { ok: true, data: session }
  }

  /**
   * Opens the bottom-right CSKH prompt immediately (used for preview/testing).
   */
  public openPromptNow(): IpcResult<TimerSnapshot> {
    if (this.phase === 'break_active') {
      return {
        ok: false,
        error: { code: 'INVALID_STATE', message: 'Đang trong phiên nghỉ mắt' }
      }
    }
    if (this.settings.strictMode && this.settings.preBreakWarningSeconds > 0) {
      this.targetEndMs = this.now() + this.settings.preBreakWarningSeconds * 1000
      this.enterStrictPreBreak()
    } else {
      this.enterPromptWaiting()
    }
    return { ok: true, data: this.getSnapshot() }
  }

  public startCustomExercises(exercises: ExerciseId[]): IpcResult<BreakSession> {
    if (exercises.length === 0) {
      return {
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'Chọn ít nhất 1 bài tập để bắt đầu' }
      }
    }

    this.activePrompt = null
    const ordered = this.orderExercises(exercises)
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
      animationSpeed: this.settings.animationSpeed,
      guideMarker: this.settings.guideMarker,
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
        this.triggerDuePromptOrBreak()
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
      this.triggerDuePromptOrBreak()
    }
  }

  private triggerDuePromptOrBreak(): void {
    if (this.settings.strictMode) {
      if (this.settings.preBreakWarningSeconds > 0) {
        this.targetEndMs = this.now() + this.settings.preBreakWarningSeconds * 1000
        this.enterStrictPreBreak()
      } else {
        this.startScheduledBreak()
      }
      return
    }
    this.enterPromptWaiting()
  }

  private enterPromptWaiting(): void {
    const { quote, soundId } = this.advancePromptMedia()
    this.phase = 'prompt_waiting'
    this.activePrompt = {
      quote,
      strictMode: false,
      countdownSeconds: null,
      soundId,
      soundEnabled: this.settings.soundEnabled,
      soundVolume: this.settings.soundVolume,
      snoozeMinutes: this.settings.snoozeMinutes,
      startedAt: this.now()
    }
    this.emitSnapshot()
  }

  private enterStrictPreBreak(): void {
    const { quote, soundId } = this.advancePromptMedia()
    this.phase = 'pre_break'
    this.activePrompt = {
      quote,
      strictMode: true,
      countdownSeconds: this.computeRemainingSeconds(),
      soundId,
      soundEnabled: this.settings.soundEnabled,
      soundVolume: this.settings.soundVolume,
      snoozeMinutes: this.settings.snoozeMinutes,
      startedAt: this.now()
    }
    this.emitSnapshot()
  }

  private advancePromptMedia(): { quote: string; soundId: string | null } {
    const nextQuoteIndex = (this.settings.lastQuoteIndex + 1) % BREAK_QUOTES.length
    const soundId = this.pickBreakSoundId()

    this.settings = {
      ...this.settings,
      lastQuoteIndex: nextQuoteIndex,
      lastSoundId: soundId
    }
    this.onPersistRotation?.({
      lastQuoteIndex: nextQuoteIndex,
      lastSoundId: soundId
    })

    return {
      quote: BREAK_QUOTES[nextQuoteIndex],
      soundId
    }
  }

  private pickBreakSoundId(): string | null {
    const existingIds = new Set(this.settings.customSounds.map((s) => s.id))
    const selected = this.settings.selectedSoundIds.filter((id) => existingIds.has(id))
    if (selected.length === 0) return null
    if (selected.length === 1) return selected[0]

    // Random pick among multiple selected tracks without immediately repeating lastSoundId.
    const candidates = selected.filter((id) => id !== this.settings.lastSoundId)
    const pool = candidates.length > 0 ? candidates : selected
    const idx = Math.min(pool.length - 1, Math.floor(this.random() * pool.length))
    return pool[idx]
  }

  private startScheduledBreak(existingQuote?: string): BreakSession {
    let quote = existingQuote
    if (!quote) {
      const nextQuoteIndex = (this.settings.lastQuoteIndex + 1) % BREAK_QUOTES.length
      this.settings = {
        ...this.settings,
        lastQuoteIndex: nextQuoteIndex
      }
      this.onPersistRotation?.({
        lastQuoteIndex: nextQuoteIndex,
        lastSoundId: this.settings.lastSoundId
      })
      quote = BREAK_QUOTES[nextQuoteIndex]
    }

    this.activePrompt = null

    // Run ALL selected exercises (in default order or Fisher-Yates shuffled when randomizeExercises is enabled).
    const exercises: ExerciseId[] = this.settings.exerciseEnabled
      ? this.orderExercises(this.settings.enabledExercises)
      : []

    const session: BreakSession = {
      sessionId: randomUUID(),
      mode: 'scheduled',
      strictMode: this.settings.strictMode,
      quote,
      introSeconds: 0, // Quote already appeared in the CSKH corner widget; start straight into Look Away 20s!
      lookAwayEnabled: this.settings.lookAwayEnabled,
      lookAwaySeconds: this.settings.lookAwaySeconds,
      exercises,
      exerciseSeconds: this.settings.exerciseSeconds,
      animationSpeed: this.settings.animationSpeed,
      guideMarker: this.settings.guideMarker,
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
      2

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
    this.activePrompt = null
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
    if (
      this.phase === 'deferred_fullscreen' ||
      this.phase === 'prompt_waiting' ||
      this.phase === 'break_active'
    ) {
      return 0
    }
    return Math.max(0, Math.ceil((this.targetEndMs - this.now()) / 1000))
  }

  private orderExercises(selected: ExerciseId[]): ExerciseId[] {
    const ordered = EXERCISE_ORDER.filter((id) => selected.includes(id))
    if (!this.settings.randomizeExercises || ordered.length <= 1) {
      return ordered
    }

    const shuffled = [...ordered]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(this.random() * (i + 1)))
      const tmp = shuffled[i]
      shuffled[i] = shuffled[j]
      shuffled[j] = tmp
    }
    return shuffled
  }

  private peekFirstExerciseId(): ExerciseId {
    const ordered = EXERCISE_ORDER.filter((id) => this.settings.enabledExercises.includes(id))
    return ordered[0] ?? EXERCISE_ORDER[0]
  }

  private async safeCheckFullscreen(): Promise<boolean> {
    try {
      return await this.checkFullscreen()
    } catch {
      return false
    }
  }

  private cloneSettings(src: AppSettings): AppSettings {
    return {
      ...src,
      enabledExercises: [...src.enabledExercises],
      customSounds: src.customSounds.map((s) => ({ ...s })),
      selectedSoundIds: [...src.selectedSoundIds]
    }
  }

  private emitSnapshot(): void {
    this.onSnapshot?.(this.getSnapshot())
  }
}
