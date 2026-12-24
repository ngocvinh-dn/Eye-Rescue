import { useEffect, useMemo, useRef, useState } from 'react'
import { AlarmClock, Lock, Square } from 'lucide-react'
import { EXERCISES } from '@shared/constants'
import { evaluateTrajectory } from '@shared/trajectories'
import type { BreakSession, ExerciseId, TrajectoryPoint } from '@shared/types'
import { GiantEyeSVG } from '../components/GiantEyeSVG'
import { HoldToSkipButton } from '../components/HoldToSkipButton'
import { TrajectoryGuideSVG } from '../components/TrajectoryGuideSVG'
import { playSoundCue } from '../utils/audioSynth'

type Stage =
  | { kind: 'intro'; durationMs: number }
  | { kind: 'look_away'; durationMs: number }
  | { kind: 'exercise'; exerciseId: ExerciseId; index: number; total: number; durationMs: number }
  | { kind: 'complete'; durationMs: number }

interface BreakOverlayPageProps {
  session: BreakSession | null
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

export function BreakOverlayPage({ session }: BreakOverlayPageProps) {
  const stages = useMemo(() => (session ? buildStages(session) : []), [session])
  const [stageIndex, setStageIndex] = useState(0)
  const [stageProgress, setStageProgress] = useState(0)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const completedSessionIdRef = useRef<string | null>(null)
  const lastSoundStageRef = useRef<string>('')

  const currentStage: Stage | undefined = stages[stageIndex]

  useEffect(() => {
    setStageIndex(0)
    setStageProgress(0)
    completedSessionIdRef.current = null
    lastSoundStageRef.current = ''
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

  // Trigger audio cues on stage entry.
  useEffect(() => {
    if (!session || !currentStage) return
    const soundKey = `${session.sessionId}:${stageIndex}:${currentStage.kind}`
    if (lastSoundStageRef.current === soundKey) return
    lastSoundStageRef.current = soundKey

    if (stageIndex === 0) {
      playSoundCue('break-start', session.soundEnabled, session.soundVolume)
    } else if (currentStage.kind === 'complete') {
      playSoundCue('break-complete', session.soundEnabled, session.soundVolume)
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
  }, [session, stageIndex, currentStage, stages.length])

  if (!session || !currentStage) {
    return <div className="h-full w-full bg-[#08100e]/95" />
  }

  const trajectoryPoint: TrajectoryPoint =
    currentStage.kind === 'exercise'
      ? evaluateTrajectory(currentStage.exerciseId, stageProgress)
      : { nx: 0, ny: 0, reversed: false }

  const ringRadius = 64
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringDashOffset = ringCircumference * stageProgress

  const isCustomPractice = session.mode === 'custom'
  const isStrictScheduled = session.mode === 'scheduled' && session.strictMode

  return (
    <main
      className="relative flex h-full w-full select-none flex-col items-center justify-between overflow-hidden px-10 py-9 text-[#dce4e1]"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(32, 89, 75, 0.36) 0%, rgba(13, 21, 20, 0.96) 62%, #08100E 100%)'
      }}
    >
      {/* Top Status Pill */}
      <header className="z-10 flex items-center justify-center gap-3 pt-1">
        {currentStage.kind === 'intro' && (
          <div className="inline-flex items-center gap-2 rounded-full border border-[#35403c] bg-[#1b2523]/95 px-5 py-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ffb872]" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wider text-[#dce4e1]">EYE RESCUE</span>
          </div>
        )}

        {currentStage.kind === 'look_away' && (
          <div className="inline-flex items-center gap-2 rounded-full border border-[#35403c] bg-[#1b2523]/95 px-5 py-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#87d5bf]" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wider text-[#dce4e1]">
              BƯỚC 1 • NHÌN RA XA
            </span>
          </div>
        )}

        {currentStage.kind === 'exercise' && (
          <>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#35403c] bg-[#1b2523]/95 px-5 py-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ffb872]" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wider text-[#dce4e1]">
                {EXERCISES[currentStage.exerciseId].badgeTitle}
              </span>
            </div>
            {currentStage.total > 1 && (
              <div className="inline-flex items-center rounded-full bg-[#20594b] px-4 py-2 font-mono-timer text-xs font-bold text-[#c1ffeb]">
                {currentStage.index + 1} / {currentStage.total}
              </div>
            )}
          </>
        )}

        {currentStage.kind === 'complete' && (
          <div className="inline-flex items-center gap-2 rounded-full border border-[#2d5a4b] bg-[#16362d]/95 px-5 py-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#87d5bf]" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wider text-[#c1ffeb]">HOÀN THÀNH</span>
          </div>
        )}
      </header>

      {/* Center Stage */}
      <section className="z-10 my-auto flex w-full max-w-4xl flex-col items-center justify-center text-center">
        {/* Stage 0: Intro Alert — Single Rotating Quote Only */}
        {currentStage.kind === 'intro' && (
          <div className="animate-er-pop-in flex flex-col items-center gap-8">
            <div className="animate-er-float">
              <GiantEyeSVG mood="alert" width={330} height={234} />
            </div>
            <h1 className="font-headline max-w-3xl text-balance text-4xl font-extrabold leading-tight tracking-tight text-[#edf4f2]">
              {session.quote}
            </h1>
          </div>
        )}

        {/* Stage 1: Look Away 20s — Clean Heading Only (No Subtitle) */}
        {currentStage.kind === 'look_away' && (
          <div className="animate-er-pop-in flex flex-col items-center gap-8">
            <div className="flex flex-wrap items-center justify-center gap-12">
              <div className="animate-er-float">
                <GiantEyeSVG mood="relax" width={270} height={192} />
              </div>

              <div className="relative flex h-44 w-44 items-center justify-center">
                <svg className="h-44 w-44 -rotate-90" viewBox="0 0 156 156" aria-hidden="true">
                  <circle
                    cx="78"
                    cy="78"
                    r={ringRadius}
                    fill="#121c1a"
                    stroke="#283531"
                    strokeWidth="9"
                  />
                  <circle
                    cx="78"
                    cy="78"
                    r={ringRadius}
                    fill="none"
                    stroke="#87D5BF"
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

        {/* Stage 2: Giant Eye Trajectory Exercise */}
        {currentStage.kind === 'exercise' && (
          <div className="flex w-full flex-col items-center gap-5">
            <GiantEyeSVG
              mood="track"
              pupilX={trajectoryPoint.nx}
              pupilY={trajectoryPoint.ny}
              width={260}
              height={180}
            />

            <TrajectoryGuideSVG exerciseId={currentStage.exerciseId} point={trajectoryPoint} />

            <p className="font-headline max-w-2xl text-balance text-2xl font-bold leading-snug text-[#edf4f2]">
              {EXERCISES[currentStage.exerciseId].instruction}
            </p>

            <div className="inline-flex items-center gap-2 rounded-full border border-[#2f3d39] bg-[#16201e] px-4 py-1.5 font-mono-timer text-sm font-bold text-[#c9e9e0]">
              <AlarmClock className="h-4 w-4 text-[#87d5bf]" />
              <span data-testid="exercise-countdown">{formatSeconds(remainingSeconds)}</span>
            </div>
          </div>
        )}

        {/* Stage 3: Happy Completion */}
        {currentStage.kind === 'complete' && (
          <div className="animate-er-pop-in flex flex-col items-center gap-6">
            <GiantEyeSVG mood="happy" width={300} height={212} />
            <h1 className="font-headline text-4xl font-extrabold text-[#c1ffeb]">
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
                className="inline-flex items-center gap-2 rounded-full border border-[#35403c] bg-[#1b2523] px-7 py-3 text-sm font-semibold text-[#dce4e1] transition-colors duration-150 hover:bg-[#232f2c]"
              >
                <Square className="h-4 w-4 text-[#ffb872]" />
                <span>Dừng tập</span>
              </button>
            ) : isStrictScheduled ? (
              <div
                data-testid="strict-mode-badge"
                className="inline-flex items-center gap-2 rounded-full border border-[#35403c] bg-[#151f1d]/90 px-5 py-2.5 text-xs font-semibold text-[#9fb2ac]"
              >
                <Lock className="h-3.5 w-3.5 text-[#ffb872]" />
                <span>Chế độ Ép nghỉ đang bật</span>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void window.eyeRescue.snoozeTimer()}
                  className="inline-flex items-center gap-2 rounded-full bg-[#28413b] px-7 py-3.5 text-sm font-semibold text-[#c9e9e0] transition-colors duration-150 hover:bg-[#315049]"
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
