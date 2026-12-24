import { useCallback, useEffect, useRef, useState } from 'react'

interface HoldToSkipButtonProps {
  label?: string
  durationMs?: number
  onComplete: () => void
  className?: string
}

export function HoldToSkipButton({
  label = 'Giữ 2s để bỏ qua',
  durationMs = 2000,
  onComplete,
  className = ''
}: HoldToSkipButtonProps) {
  const [progress, setProgress] = useState(0)
  const rafRef = useRef<number | null>(null)
  const startTimeRef = useRef<number | null>(null)
  const completedRef = useRef(false)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  const cancelHold = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    startTimeRef.current = null
    completedRef.current = false
    setProgress(0)
  }, [])

  const startHold = useCallback(() => {
    if (startTimeRef.current !== null) return
    completedRef.current = false
    startTimeRef.current = performance.now()

    const step = (now: number): void => {
      if (startTimeRef.current === null) return
      const ratio = Math.min(1, (now - startTimeRef.current) / durationMs)
      setProgress(ratio)
      if (ratio >= 1) {
        if (!completedRef.current) {
          completedRef.current = true
          onCompleteRef.current()
        }
        return
      }
      rafRef.current = requestAnimationFrame(step)
    }

    rafRef.current = requestAnimationFrame(step)
  }, [durationMs])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
      }
    }
  }, [])

  const circumference = 2 * Math.PI * 9
  const dashOffset = circumference * (1 - progress)

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (e.button === 0) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            // Ignore in synthetic pointer environments.
          }
          startHold()
        }
      }}
      onPointerUp={(e) => {
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId)
          }
        } catch {
          // Ignore
        }
        cancelHold()
      }}
      onPointerCancel={cancelHold}
      onLostPointerCapture={cancelHold}
      onKeyDown={(e) => {
        if (e.code === 'Space' && !e.repeat) {
          e.preventDefault()
          startHold()
        }
      }}
      onKeyUp={(e) => {
        if (e.code === 'Space') {
          e.preventDefault()
          cancelHold()
        }
      }}
      aria-label={label}
      className={`relative inline-flex select-none items-center justify-center gap-2.5 overflow-hidden rounded-full border border-[#35403c] bg-[#1b2523] px-7 py-3.5 text-sm font-semibold text-[#dce4e1] transition-colors duration-150 hover:bg-[#232f2c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#87d5bf] ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 origin-left bg-[#20594b]/65"
        style={{ transform: `scaleX(${progress})` }}
      />
      <svg className="relative z-10 h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="#35403C" strokeWidth="2.5" />
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="#FFB872"
          strokeWidth="2.5"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform="rotate(-90 12 12)"
        />
      </svg>
      <span className="relative z-10">{label}</span>
    </button>
  )
}
