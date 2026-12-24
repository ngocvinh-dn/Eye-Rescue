import { describe, expect, it } from 'vitest'
import { BREAK_QUOTES, DEFAULT_SETTINGS, EXERCISE_ORDER } from '@shared/constants'
import { TimerEngine } from '@main/timerEngine'

describe('TimerEngine', () => {
  it('transitions running -> pre_break -> break_active -> running without drift', async () => {
    let nowMs = 1_000_000
    const engine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        workIntervalMinutes: 1,
        preBreakWarningSeconds: 10
      },
      now: () => nowMs
    })

    expect(engine.getSnapshot().phase).toBe('running')
    expect(engine.getSnapshot().remainingSeconds).toBe(60)

    nowMs += 50_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('pre_break')
    expect(engine.getSnapshot().preBreakSecondsLeft).toBe(10)

    nowMs += 10_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('break_active')

    const session = engine.getActiveSession()
    expect(session).not.toBeNull()
    expect(session?.quote).toBe(BREAK_QUOTES[0])
    expect(session?.exercises).toEqual(['circle'])

    const completed = engine.completeBreak(session!.sessionId)
    expect(completed.ok).toBe(true)
    expect(engine.getSnapshot().phase).toBe('running')
    expect(engine.getSnapshot().remainingSeconds).toBe(60)
  })

  it('rotates through all 8 quotes and 6 exercises without immediate repeats', () => {
    const engine = new TimerEngine({
      initialSettings: { ...DEFAULT_SETTINGS }
    })

    const seenQuotes: string[] = []
    const seenExercises: string[] = []
    for (let i = 0; i < BREAK_QUOTES.length; i++) {
      const res = engine.startBreakNow()
      expect(res.ok).toBe(true)
      if (res.ok) {
        seenQuotes.push(res.data.quote)
        seenExercises.push(res.data.exercises[0])
        engine.completeBreak(res.data.sessionId)
      }
    }

    expect(seenQuotes).toEqual([...BREAK_QUOTES])
    expect(seenExercises.slice(0, 6)).toEqual([...EXERCISE_ORDER])
  })

  it('defers break during fullscreen app and resumes after exiting fullscreen', async () => {
    let nowMs = 2_000_000
    let fullscreen = true

    const engine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        workIntervalMinutes: 1,
        preBreakWarningSeconds: 10,
        deferOnFullscreenApp: true
      },
      now: () => nowMs,
      checkFullscreen: async () => fullscreen
    })

    nowMs += 51_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('deferred_fullscreen')

    fullscreen = false
    nowMs += 15_000
    await engine.tick()
    // Waiting 3s stability window
    expect(engine.getSnapshot().phase).toBe('deferred_fullscreen')

    nowMs += 3_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('pre_break')
  })

  it('auto-pauses on idle threshold and resets clean work cycle upon return', () => {
    let nowMs = 3_000_000
    const engine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        workIntervalMinutes: 20,
        idleThresholdMinutes: 5,
        autoPauseOnIdle: true
      },
      now: () => nowMs
    })

    nowMs += 600_000 // 10 minutes elapsed
    expect(engine.getSnapshot().remainingSeconds).toBe(600)

    engine.handleIdleSeconds(305)
    expect(engine.getSnapshot().phase).toBe('idle_paused')

    engine.handleIdleSeconds(1)
    expect(engine.getSnapshot().phase).toBe('running')
    expect(engine.getSnapshot().remainingSeconds).toBe(1200)
  })

  it('blocks hold_skip and snooze in scheduled strictMode, allows emergency exit and custom practice stop', () => {
    const engine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        strictMode: true
      }
    })

    engine.startBreakNow()
    expect(engine.skipBreak('hold_skip').ok).toBe(false)
    expect(engine.snooze(5).ok).toBe(false)
    expect(engine.skipBreak('emergency').ok).toBe(true)
    expect(engine.getSnapshot().phase).toBe('running')

    const custom = engine.startCustomExercises([...EXERCISE_ORDER])
    expect(custom.ok).toBe(true)
    if (custom.ok) {
      expect(custom.data.exercises).toEqual([...EXERCISE_ORDER])
      expect(custom.data.strictMode).toBe(false)
    }
    expect(engine.skipBreak('custom_stop').ok).toBe(true)
  })

  it('auto-closes stuck break overlay after watchdog grace window', async () => {
    let nowMs = 4_000_000
    const engine = new TimerEngine({
      initialSettings: {
        ...DEFAULT_SETTINGS,
        introMessageSeconds: 3,
        lookAwaySeconds: 20,
        exerciseSeconds: 20
      },
      now: () => nowMs
    })

    engine.startBreakNow()
    expect(engine.getSnapshot().phase).toBe('break_active')

    // 3 + 20 + 20 + 2 + 5 = 50s total watchdog
    nowMs += 51_000
    await engine.tick()
    expect(engine.getSnapshot().phase).toBe('running')
    expect(engine.getActiveSession()).toBeNull()
  })
})
