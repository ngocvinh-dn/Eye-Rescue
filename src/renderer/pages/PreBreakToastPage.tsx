import { useEffect } from 'react'
import type { AppSettings, TimerSnapshot } from '@shared/types'

interface PreBreakToastPageProps {
  timer: TimerSnapshot | null
  settings: AppSettings | null
}

export function PreBreakToastPage({ timer, settings }: PreBreakToastPageProps) {
  useEffect(() => {
    document.body.classList.add('er-transparent')
    return () => {
      document.body.classList.remove('er-transparent')
    }
  }, [])

  const secondsLeft = timer?.preBreakSecondsLeft ?? timer?.remainingSeconds ?? 10
  const snoozeMinutes = settings?.snoozeMinutes ?? 5

  return (
    <div className="flex h-full w-full items-center justify-center p-2">
      <div className="animate-er-toast-in flex w-full items-center justify-between gap-3 rounded-2xl border border-[#2f403b] bg-[#131d1b]/95 px-4 py-3 text-[#edf4f2] shadow-[0_14px_34px_rgba(0,0,0,0.42)]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#20594b]/60">
            <svg width="28" height="20" viewBox="0 0 36 26" fill="none" aria-hidden="true">
              <path
                d="M3 13C7 5.5 13 3 18 3C23 3 29 5.5 33 13C29 20.5 23 23 18 23C13 23 7 20.5 3 13Z"
                fill="#EEF4F0"
                stroke="#08100E"
                strokeWidth="2.2"
              />
              <circle cx="18" cy="13" r="5.5" fill="#2A7B68" />
              <circle cx="18" cy="13" r="2.6" fill="#0D1514" />
              <circle cx="16.4" cy="11.4" r="1.2" fill="#FFFFFF" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="font-headline text-sm font-bold leading-tight text-[#edf4f2]">
              Sắp nghỉ mắt
            </p>
            <p className="mt-0.5 text-xs text-[#9fb2ac]">
              Còn <span className="font-mono-timer font-bold text-[#ffb872]">{secondsLeft}s</span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void window.eyeRescue.snoozeTimer(snoozeMinutes)}
            className="rounded-full bg-[#243631] px-3 py-1.5 text-xs font-semibold text-[#c9e9e0] transition-colors hover:bg-[#2f453f]"
          >
            Hoãn {snoozeMinutes}p
          </button>
          <button
            type="button"
            onClick={() => void window.eyeRescue.startBreakNow()}
            className="rounded-full bg-[#87d5bf] px-3.5 py-1.5 text-xs font-bold text-[#00382d] transition-colors hover:bg-[#9ee0ce]"
          >
            Nghỉ ngay
          </button>
        </div>
      </div>
    </div>
  )
}
