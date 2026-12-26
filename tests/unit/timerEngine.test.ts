import { describe, expect, it } from 'vitest'
import { BREAK_QUOTES, DEFAULT_SETTINGS, EXERCISE_ORDER } from '@shared/constants'
import { TimerEngine } from '@main/timerEngine'

describe('TimerEngine (v1.1.0)', () => {
  it('enters prompt_waiting at 0s in normal mode, then runs ALL selected exercises on accept', async () => {
    let nowMs = 1_000_000
    const engine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        workIntervalMinutes: 1,
        enabledExercises: ['circle', 'horizontal', 'figure8'],
        strictMode: false
      },
      now: () => nowMs
    })

    expect(engine.getSnapshot().phase).toBe('running')

    nowMs += 60_000
    await engine.tick()
    const snap = engine.getSnapshot()
    expect(snap.phase).toBe('prompt_waiting')
    expect(snap.prompt?.quote).toBe(BREAK_QUOTES[0])
    expect(snap.prompt?.strictMode).toBe(false)

    // Stays peacefully in prompt_waiting until user clicks Start or Skip
    nowMs += 120_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('prompt_waiting')

    const accepted = engine.acceptPromptBreak()
    expect(accepted.ok).toBe(true)
    if (accepted.ok) {
      expect(accepted.data.introSeconds).toBe(0)
      expect(accepted.data.lookAwayEnabled).toBe(true)
      expect(accepted.data.exercises).toEqual(['circle', 'horizontal', 'figure8'])
    }

    const completed = engine.completeBreak(engine.getActiveSession()!.sessionId)
    expect(completed.ok).toBe(true)
    expect(engine.getSnapshot().phase).toBe('running')
    expect(engine.getSnapshot().remainingSeconds).toBe(60)
  })

  it('dismissPrompt closes CSKH widget and starts a fresh work cycle', () => {
    const engine = new TimerEngine({
      initialSettings: { ...DEFAULT_SETTINGS, workIntervalMinutes: 20, strictMode: false }
    })

    engine.openPromptNow()
    expect(engine.getSnapshot().phase).toBe('prompt_waiting')

    const dismissed = engine.dismissPrompt()
    expect(dismissed.ok).toBe(true)
    expect(engine.getSnapshot().phase).toBe('running')
    expect(engine.getSnapshot().remainingSeconds).toBe(1200)
  })

  it('selects single custom sound deterministically and randomizes multiple sounds without immediate repeat', () => {
    const sounds = [
      { id: 's1', name: 'Track 1', fileName: 'sound_s1.wav', durationSeconds: 12, createdAt: '2026-01-01' },
      { id: 's2', name: 'Track 2', fileName: 'sound_s2.wav', durationSeconds: 18, createdAt: '2026-01-01' }
    ]

    // Single sound selected
    const singleEngine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        customSounds: sounds,
        selectedSoundIds: ['s1']
      }
    })
    singleEngine.openPromptNow()
    expect(singleEngine.getSnapshot().prompt?.soundId).toBe('s1')

    // Multiple sounds selected -> never repeats previous track
    const multiEngine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        customSounds: sounds,
        selectedSoundIds: ['s1', 's2'],
        lastSoundId: 's1'
      },
      random: () => 0
    })
    multiEngine.openPromptNow()
    expect(multiEngine.getSnapshot().prompt?.soundId).toBe('s2')
    multiEngine.dismissPrompt()
    multiEngine.openPromptNow()
    expect(multiEngine.getSnapshot().prompt?.soundId).toBe('s1')
  })

  it('strict mode warns with 10s countdown then auto-launches strict break', async () => {
    let nowMs = 2_000_000
    const engine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        workIntervalMinutes: 1,
        preBreakWarningSeconds: 10,
        strictMode: true
      },
      now: () => nowMs
    })

    nowMs += 50_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('pre_break')
    expect(engine.getSnapshot().prompt?.strictMode).toBe(true)
    expect(engine.dismissPrompt().ok).toBe(false)
    expect(engine.snooze(5).ok).toBe(false)

    nowMs += 10_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('break_active')
    expect(engine.skipBreak('hold_skip').ok).toBe(false)
    expect(engine.skipBreak('emergency').ok).toBe(true)
    expect(engine.getSnapshot().phase).toBe('running')
  })

  it('defers break during fullscreen app and resumes after exiting fullscreen', async () => {
    let nowMs = 3_000_000
    let fullscreen = true

    const engine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        workIntervalMinutes: 1,
        deferOnFullscreenApp: true,
        strictMode: false
      },
      now: () => nowMs,
      checkFullscreen: async () => fullscreen
    })

    nowMs += 60_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('deferred_fullscreen')

    fullscreen = false
    nowMs += 15_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('deferred_fullscreen')

    nowMs += 3_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('prompt_waiting')
  })

  it('auto-pauses on idle threshold and resets clean work cycle upon return', () => {
    let nowMs = 4_000_000
    const engine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        workIntervalMinutes: 20,
        idleThresholdMinutes: 5,
        autoPauseOnIdle: true
      },
      now: () => nowMs
    })

    nowMs += 600_000
    engine.handleIdleSeconds(305)
    expect(engine.getSnapshot().phase).toBe('idle_paused')

    engine.handleIdleSeconds(1)
    expect(engine.getSnapshot().phase).toBe('running')
    expect(engine.getSnapshot().remainingSeconds).toBe(1200)
  })

  it('propagates live animationSpeed update to active break session and respects custom stop', () => {
    const engine = new TimerEngine({
      initialSettings: { ...DEFAULT_SETTINGS, strictMode: true, animationSpeed: 1 }
    })

    const custom = engine.startCustomExercises([...EXERCISE_ORDER])
    expect(custom.ok).toBe(true)
    expect(engine.getActiveSession()?.animationSpeed).toBe(1)

    engine.applySettings({ ...DEFAULT_SETTINGS, strictMode: true, animationSpeed: 2 })
    expect(engine.getActiveSession()?.animationSpeed).toBe(2)

    expect(engine.skipBreak('custom_stop').ok).toBe(true)
  })

  it('shuffles selected exercises for both scheduled and custom breaks when randomizeExercises is enabled', () => {
    // Deterministic random() returning 0 always swaps index i with index 0 in Fisher-Yates,
    // turning ['circle', 'horizontal', 'vertical', 'figure8'] into ['horizontal', 'vertical', 'figure8', 'circle'].
    const selected = ['circle', 'horizontal', 'vertical', 'figure8'] as const
    const engine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        enabledExercises: [...selected],
        randomizeExercises: true
      },
      random: () => 0
    })

    const scheduled = engine.startBreakNow()
    expect(scheduled.ok).toBe(true)
    if (scheduled.ok) {
      expect(scheduled.data.exercises).toEqual(['horizontal', 'vertical', 'figure8', 'circle'])
      expect(scheduled.data.exercises).not.toEqual([...selected])
    }
    engine.skipBreak('hold_skip')

    const custom = engine.startCustomExercises([...selected])
    expect(custom.ok).toBe(true)
    if (custom.ok) {
      expect(custom.data.exercises).toEqual(['horizontal', 'vertical', 'figure8', 'circle'])
    }
    engine.skipBreak('custom_stop')
  })
})
