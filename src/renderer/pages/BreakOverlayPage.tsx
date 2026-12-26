import { useEffect, useMemo, useRef, useState } from 'react'
import { AlarmClock, Gauge, Lock, Square } from 'lucide-react'
import { ANIMATION_SPEEDS, EXERCISES } from '@shared/constants'
import { THEMES } from '@shared/themes'
import { evaluateTrajectory } from '@shared/trajectories'
import type { AnimationSpeed, BreakSession, ExerciseId, ThemeId, TrajectoryPoint } from '@shared/types'
import { GiantEyeSVG } from '../components/GiantEyeSVG'
import { HoldToSkipButton } from '../components/HoldToSkipButton'
import { TrajectoryGuideSVG } from '../components/TrajectoryGuideSVG'
import { playSoundCue, type SoundCue } from '../utils/audioSynth'

type Stage =
  | { kind: 'intro'; durationMs: number }
  | { kind: 'look_away'; durationMs: number }
  | { kind: 'exercise'; exerciseId: ExerciseId; index: number; total: number; durationMs: number }
  | { kind: 'complete'; durationMs: number }

interface BreakOverlayPageProps {
  session: BreakSession | null
  themeId: ThemeId
}

function buildStages(session: BreakSession): Stage[] {
  const stages: Stage[] = []

  if (session.mode === 'scheduled' && session.introSeconds > 0) {
    stages.push({ kind: 'intro', durationMs: session.introSeconds * 1000 })
  }

  if (session.lookAwayEnabled && session.lookAwaySeconds > 0) {
    stages.push({ kind: 'look_away', durationMs: session.lookAwaySeconds * 1000 })
  }

  const total = session.exercises.length
  session.exercises.forEach((exerciseId, index) => {
    stages.push({
      kind: 'exercise',
      exerciseId,
      index,
      total,
      durationMs: session.exerciseSeconds * 1000
    })
  })

  stages.push({ kind: 'complete', durationMs: 1600 })
  return stages
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.ceil(sec))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function BreakOverlayPage({ session, themeId }: BreakOverlayPageProps) {
  const palette = THEMES[themeId]
  const stages = useMemo(() => (session ? buildStages(session) : []), [session])
  const [stageIndex, setStageIndex] = useState(0)
  const [stageProgress, setStageProgress] = useState(0)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const [localSpeed, setLocalSpeed] = useState<AnimationSpeed>(session?.animationSpeed ?? 1)
  const [lastSoundCue, setLastSoundCue] = useState<SoundCue | null>(null)
  const completedSessionIdRef = useRef<string | null>(null)
  const lastSoundStageRef = useRef<string>('')
  const prevStageKeyRef = useRef<string>('')
  const prevReversedRef = useRef<boolean>(false)

  const currentStage: Stage | undefined = stages[stageIndex]

  useEffect(() => {
    if (session?.animationSpeed) {
      setLocalSpeed(session.animationSpeed)
    }
  }, [session?.animationSpeed])

  useEffect(() => {
    setStageIndex(0)
    setStageProgress(0)
    setLastSoundCue(null)
    completedSessionIdRef.current = null
    lastSoundStageRef.current = ''
    prevStageKeyRef.current = ''
    prevReversedRef.current = false
  }, [session?.sessionId])

  // Renderer-side fallback for emergency exit (Ctrl+Shift+Alt+E) regardless of IME/keyboard layout.
  useEffect(() => {
    if (!session) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (
        event.ctrlKey &&
        event.shiftKey &&
        event.altKey &&
        (event.code === 'KeyE' || event.key.toLowerCase() === 'e')
      ) {
        event.preventDefault()
        void window.eyeRescue.skipBreak('emergency')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [session])

  // Trigger audio cues on stage entry (Step 2 exercise switch + completion chime; look-away ting fires on exit).
  useEffect(() => {
    if (!session || !currentStage) return
    const soundKey = `${session.sessionId}:${stageIndex}:${currentStage.kind}`
    if (lastSoundStageRef.current === soundKey) return
    lastSoundStageRef.current = soundKey

    if (currentStage.kind === 'exercise' && currentStage.index > 0) {
      playSoundCue('exercise-switch', session.soundEnabled, session.soundVolume)
      setLastSoundCue('exercise-switch')
      return
    }

    if (currentStage.kind === 'complete') {
      playSoundCue('break-complete', session.soundEnabled, session.soundVolume)
      setLastSoundCue('break-complete')
    }
  }, [session, stageIndex, currentStage])

  // Smooth 60fps animation & countdown loop per stage.
  useEffect(() => {
    if (!session || !currentStage) return

    const startTime = performance.now()
    let rafId = 0
    let finished = false

    const frame = (now: number): void => {
      if (finished) return
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / currentStage.durationMs)
      const leftSec = Math.max(0, (currentStage.durationMs - elapsed) / 1000)

      setStageProgress(progress)
      setRemainingSeconds(leftSec)

      if (progress >= 1) {
        finished = true
        if (currentStage.kind === 'look_away') {
          playSoundCue('look-away-done', session.soundEnabled, session.soundVolume)
          setLastSoundCue('look-away-done')
        }

        if (stageIndex + 1 < stages.length) {
          setStageIndex((prev) => prev + 1)
          setStageProgress(0)
        } else if (completedSessionIdRef.current !== session.sessionId) {
          completedSessionIdRef.current = session.sessionId
          void window.eyeRescue.completeBreak(session.sessionId)
        }
        return
      }

      rafId = requestAnimationFrame(frame)
    }

    rafId = requestAnimationFrame(frame)
    return () => {
      finished = true
      cancelAnimationFrame(rafId)
    }
  }, [session?.sessionId, stageIndex, currentStage, stages.length, session])

  function handleCycleSpeed(): void {
    const idx = ANIMATION_SPEEDS.indexOf(localSpeed)
    const nextSpeed = ANIMATION_SPEEDS[(idx + 1) % ANIMATION_SPEEDS.length]
    setLocalSpeed(nextSpeed)
    void window.eyeRescue.updateSettings({ animationSpeed: nextSpeed })
  }

  const trajectoryPoint: TrajectoryPoint =
    currentStage?.kind === 'exercise'
      ? evaluateTrajectory(currentStage.exerciseId, stageProgress, localSpeed)
      : { nx: 0, ny: 0, reversed: false }

  // Play soft direction-reversal sound cue when circle / zigzag / spiral flips direction mid-exercise.
  useEffect(() => {
    if (!session || !currentStage || currentStage.kind !== 'exercise') {
      prevStageKeyRef.current = ''
      prevReversedRef.current = false
      return
    }

    const stageKey = `${session.sessionId}:${stageIndex}:${currentStage.exerciseId}`
    if (prevStageKeyRef.current !== stageKey) {
      prevStageKeyRef.current = stageKey
      prevReversedRef.current = trajectoryPoint.reversed
      return
    }

    if (
      EXERCISES[currentStage.exerciseId].hasReverseHalf &&
      stageProgress > 0 &&
      stageProgress < 0.99 &&
      trajectoryPoint.reversed !== prevReversedRef.current
    ) {
      prevReversedRef.current = trajectoryPoint.reversed
      playSoundCue('exercise-reverse', session.soundEnabled, session.soundVolume)
      setLastSoundCue('exercise-reverse')
    }
  }, [session, stageIndex, currentStage, stageProgress, trajectoryPoint.reversed])

  if (!session || !currentStage) {
    return <div className="h-full w-full" style={{ backgroundColor: palette.overlayBg }} />
  }

  const ringRadius = 64
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringDashOffset = ringCircumference * stageProgress

  const isCustomPractice = session.mode === 'custom'
  const isStrictScheduled = session.mode === 'scheduled' && session.strictMode

  return (
    <main
      data-last-sound-cue={lastSoundCue ?? ''}
      className="relative flex h-full w-full select-none flex-col items-center justify-between overflow-hidden px-10 py-9 text-[#dce4e1]"
      style={{
        background: `radial-gradient(circle at 50% 42%, ${palette.overlayRadial} 0%, ${palette.overlayBg}f5 64%, ${palette.overlayBg} 100%)`
      }}
    >
      {/* Top Status Pill */}
      <header className="z-10 flex items-center justify-center gap-3 pt-1">
        {currentStage.kind === 'intro' && (
          <div
            className="inline-flex items-center gap-2 rounded-full px-5 py-2"
            style={{ backgroundColor: palette.overlayCardBg, border: `1px solid ${palette.overlayCardBorder}` }}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: palette.eyeWarm }} aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wider text-[#dce4e1]">EYE RESCUE</span>
          </div>
        )}

        {currentStage.kind === 'look_away' && (
          <div
            className="inline-flex items-center gap-2 rounded-full px-5 py-2"
            style={{ backgroundColor: palette.overlayCardBg, border: `1px solid ${palette.overlayCardBorder}` }}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: palette.eyeAccent }} aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wider text-[#dce4e1]">
              BƯỚC 1 • NHÌN RA XA
            </span>
          </div>
        )}

        {currentStage.kind === 'exercise' && (
          <>
            <div
              className="inline-flex items-center gap-2 rounded-full px-5 py-2"
              style={{ backgroundColor: palette.overlayCardBg, border: `1px solid ${palette.overlayCardBorder}` }}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: palette.eyeWarm }} aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wider text-[#dce4e1]">
                {EXERCISES[currentStage.exerciseId].badgeTitle}
              </span>
            </div>
            {currentStage.total > 1 && (
              <div
                className="inline-flex items-center rounded-full px-4 py-2 font-mono-timer text-xs font-bold"
                style={{ backgroundColor: `${palette.eyeIrisOuter}55`, color: palette.eyeAccent }}
              >
                {currentStage.index + 1} / {currentStage.total}
              </div>
            )}
          </>
        )}

        {currentStage.kind === 'complete' && (
          <div
            className="inline-flex items-center gap-2 rounded-full px-5 py-2"
            style={{ backgroundColor: `${palette.eyeIrisOuter}45`, border: `1px solid ${palette.eyeAccent}55` }}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: palette.eyeAccent }} aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wider text-[#e8fff7]">HOÀN THÀNH</span>
          </div>
        )}
      </header>

      {/* Center Stage */}
      <section className="z-10 my-auto flex w-full max-w-4xl flex-col items-center justify-center text-center">
        {currentStage.kind === 'intro' && (
          <div className="animate-er-pop-in flex flex-col items-center gap-8">
            <div className="animate-er-float">
              <GiantEyeSVG mood="alert" themeId={themeId} width={330} height={234} />
            </div>
            <h1 className="font-headline max-w-3xl text-balance text-4xl font-extrabold leading-tight tracking-tight text-[#edf4f2]">
              {session.quote}
            </h1>
          </div>
        )}

        {currentStage.kind === 'look_away' && (
          <div className="animate-er-pop-in flex flex-col items-center gap-8">
            <div className="flex flex-wrap items-center justify-center gap-12">
              <div className="animate-er-float">
                <GiantEyeSVG mood="relax" themeId={themeId} width={270} height={192} />
              </div>

              <div className="relative flex h-44 w-44 items-center justify-center">
                <svg className="h-44 w-44 -rotate-90" viewBox="0 0 156 156" aria-hidden="true">
                  <circle
                    cx="78"
                    cy="78"
                    r={ringRadius}
                    fill={palette.overlayCardBg}
                    stroke={palette.overlayCardBorder}
                    strokeWidth="9"
                  />
                  <circle
                    cx="78"
                    cy="78"
                    r={ringRadius}
                    fill="none"
                    stroke={palette.eyeAccent}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span
                    data-testid="look-away-countdown"
                    className="font-mono-timer text-4xl font-bold tracking-tight text-[#edf4f2]"
                  >
                    {formatSeconds(remainingSeconds)}
                  </span>
                  <span className="mt-1 text-xs font-medium text-[#9fb2ac]">giây còn lại</span>
                </div>
              </div>
            </div>

            <h1 className="font-headline text-4xl font-extrabold tracking-tight text-[#edf4f2]">
              Nhìn ra xa ngoài cửa sổ (~6m)
            </h1>
          </div>
        )}

        {currentStage.kind === 'exercise' && (
          <div className="flex w-full flex-col items-center gap-5">
            <GiantEyeSVG
              mood="track"
              themeId={themeId}
              pupilX={trajectoryPoint.nx}
              pupilY={trajectoryPoint.ny}
              width={260}
              height={180}
            />

            <TrajectoryGuideSVG
              exerciseId={currentStage.exerciseId}
              point={trajectoryPoint}
              themeId={themeId}
              guideMarker={session.guideMarker}
            />

            <p className="font-headline max-w-2xl text-balance text-2xl font-bold leading-snug text-[#edf4f2]">
              {EXERCISES[currentStage.exerciseId].instruction}
            </p>

            <div className="flex items-center gap-2.5">
              <div
                className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-mono-timer text-sm font-bold text-[#e6f3ef]"
                style={{ backgroundColor: palette.overlayCardBg, border: `1px solid ${palette.overlayCardBorder}` }}
              >
                <AlarmClock className="h-4 w-4" style={{ color: palette.eyeAccent }} />
                <span data-testid="exercise-countdown">{formatSeconds(remainingSeconds)}</span>
              </div>

              {/* Quick animation speed pill (changes motion speed only, never timer duration) */}
              <button
                type="button"
                aria-label={`Tốc độ hoạt ảnh ${localSpeed}x — bấm để đổi tốc độ`}
                onClick={handleCycleSpeed}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono-timer text-xs font-bold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: `${palette.eyeIrisOuter}45`,
                  border: `1px solid ${palette.eyeAccent}55`,
                  color: palette.eyeAccent
                }}
              >
                <Gauge className="h-3.5 w-3.5" />
                <span>{localSpeed}x</span>
              </button>
            </div>
          </div>
        )}

        {currentStage.kind === 'complete' && (
          <div className="animate-er-pop-in flex flex-col items-center gap-6">
            <GiantEyeSVG mood="happy" themeId={themeId} width={300} height={212} />
            <h1 className="font-headline text-4xl font-extrabold" style={{ color: palette.eyeAccent }}>
              Mắt khỏe hơn rồi đó!
            </h1>
            <p className="text-base text-[#9fb2ac]">
              Đôi mắt đã được sạc pin — quay lại làm việc thật thoải mái nhé.
            </p>
          </div>
        )}
      </section>

      {/* Bottom Action Bar */}
      <footer className="z-10 flex h-16 shrink-0 items-center justify-center gap-4 pb-1">
        {currentStage.kind !== 'complete' && (
          <>
            {isCustomPractice ? (
              <button
                type="button"
                onClick={() => void window.eyeRescue.skipBreak('custom_stop')}
                className="inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-[#dce4e1] transition-colors duration-150 hover:bg-white/10"
                style={{ backgroundColor: palette.overlayCardBg, border: `1px solid ${palette.overlayCardBorder}` }}
              >
                <Square className="h-4 w-4" style={{ color: palette.eyeWarm }} />
                <span>Dừng tập</span>
              </button>
            ) : isStrictScheduled ? (
              <div
                data-testid="strict-mode-badge"
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-[#9fb2ac]"
                style={{ backgroundColor: palette.overlayCardBg, border: `1px solid ${palette.overlayCardBorder}` }}
              >
                <Lock className="h-3.5 w-3.5" style={{ color: palette.eyeWarm }} />
                <span>Chế độ Ép nghỉ đang bật</span>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void window.eyeRescue.snoozeTimer()}
                  className="inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-[#e6f3ef] transition-opacity hover:opacity-90"
                  style={{ backgroundColor: `${palette.eyeIrisOuter}65` }}
                >
                  <AlarmClock className="h-4 w-4" />
                  <span>Hoãn {session.snoozeMinutes} phút</span>
                </button>
                <HoldToSkipButton
                  onComplete={() => {
                    void window.eyeRescue.skipBreak('hold_skip')
                  }}
                />
              </>
            )}
          </>
        )}
      </footer>
    </main>
  )
}
