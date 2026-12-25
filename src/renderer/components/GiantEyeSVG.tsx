import { useEffect, useId, useState } from 'react'
import { THEMES } from '@shared/themes'
import type { ThemeId } from '@shared/types'

export type EyeMood = 'alert' | 'relax' | 'track' | 'happy'

interface GiantEyeSVGProps {
  mood: EyeMood
  themeId?: ThemeId
  pupilX?: number
  pupilY?: number
  width?: number
  height?: number
  className?: string
}

export function GiantEyeSVG({
  mood,
  themeId = 'sage',
  pupilX = 0,
  pupilY = 0,
  width = 310,
  height = 220,
  className = ''
}: GiantEyeSVGProps) {
  const clipId = useId()
  const [blinking, setBlinking] = useState(false)
  const palette = THEMES[themeId]

  useEffect(() => {
    if (mood === 'happy' || mood === 'track') {
      setBlinking(false)
      return
    }

    let blinkTimer: ReturnType<typeof setTimeout> | null = null
    let scheduleTimer: ReturnType<typeof setTimeout> | null = null
    let cancelled = false

    const scheduleNextBlink = (): void => {
      const delayMs = 3400 + Math.random() * 2000
      scheduleTimer = setTimeout(() => {
        if (cancelled) return
        setBlinking(true)
        blinkTimer = setTimeout(() => {
          if (cancelled) return
          setBlinking(false)
          scheduleNextBlink()
        }, 150)
      }, delayMs)
    }

    scheduleNextBlink()
    return () => {
      cancelled = true
      if (scheduleTimer) clearTimeout(scheduleTimer)
      if (blinkTimer) clearTimeout(blinkTimer)
    }
  }, [mood])

  const clampedX = Math.max(-1, Math.min(1, pupilX))
  const clampedY = Math.max(-1, Math.min(1, pupilY))

  const offsetX = mood === 'relax' ? 12 : mood === 'track' ? clampedX * 38 : clampedX * 10
  const offsetY = mood === 'relax' ? -5 : mood === 'track' ? clampedY * 24 : clampedY * 6

  if (mood === 'happy') {
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 310 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Linh vật mắt Eye Rescue đang cười vui vì bạn đã nghỉ xong"
        className={className}
      >
        <ellipse cx="155" cy="116" rx="132" ry="86" fill={palette.eyeHalo} fillOpacity="0.34" />
        <path
          d="M52 72L57 58L62 72L76 77L62 82L57 96L52 82L38 77L52 72Z"
          fill={palette.eyeWarm}
        />
        <path
          d="M254 68L258 58L262 68L272 72L262 76L258 86L254 76L244 72L254 68Z"
          fill={palette.eyeAccent}
        />
        <circle cx="155" cy="34" r="6" fill={palette.eyeWarm} fillOpacity="0.85" />
        <path
          d="M38 118C66 64 114 48 155 48C196 48 244 64 272 118C244 172 196 188 155 188C114 188 66 172 38 118Z"
          fill="#EEF4F0"
          stroke="#08100E"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          d="M92 124C110 92 132 84 155 84C178 84 200 92 218 124"
          stroke="#0D1514"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <ellipse cx="76" cy="144" rx="18" ry="10" fill={palette.eyeWarm} fillOpacity="0.65" />
        <ellipse cx="234" cy="144" rx="18" ry="10" fill={palette.eyeWarm} fillOpacity="0.65" />
      </svg>
    )
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 310 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Linh vật mắt khổng lồ Eye Rescue"
      className={className}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M35 116C62 56 112 38 155 38C198 38 248 56 275 116C248 176 198 194 155 194C112 194 62 176 35 116Z" />
        </clipPath>
      </defs>

      <ellipse cx="155" cy="116" rx="134" ry="88" fill={palette.eyeHalo} fillOpacity="0.3" />

      {mood === 'alert' && (
        <>
          <path d="M88 46C80 32 72 26 64 22" stroke={palette.eyeAccent} strokeWidth="5" strokeLinecap="round" />
          <path d="M155 32V16" stroke={palette.eyeWarm} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M222 46C230 32 238 26 246 22" stroke={palette.eyeAccent} strokeWidth="5" strokeLinecap="round" />
          <path d="M36 92L41 80L46 92L58 97L46 102L41 114L36 102L24 97L36 92Z" fill={palette.eyeWarm} />
          <circle cx="272" cy="82" r="6" fill={palette.eyeAccent} fillOpacity="0.7" />
          <circle cx="282" cy="136" r="4" fill={palette.eyeWarm} fillOpacity="0.8" />
        </>
      )}

      {mood === 'relax' && (
        <>
          <path d="M254 54L259 42L264 54L276 59L264 64L259 76L254 64L242 59L254 54Z" fill={palette.eyeAccent} />
          <circle cx="277" cy="78" r="4" fill={palette.eyeWarm} fillOpacity="0.8" />
        </>
      )}

      <path
        d="M35 116C62 56 112 38 155 38C198 38 248 56 275 116C248 176 198 194 155 194C112 194 62 176 35 116Z"
        fill="#EEF4F0"
        stroke="#08100E"
        strokeWidth="6"
        strokeLinejoin="round"
      />

      <g clipPath={`url(#${clipId})`}>
        <path
          d="M46 116C72 68 116 50 155 50C194 50 238 68 264 116C238 78 194 64 155 64C116 64 72 78 46 116Z"
          fill="#DDE9E6"
        />

        <g transform={`translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)})`}>
          <circle cx="155" cy="116" r="53" fill={palette.eyeIrisOuter} stroke="#08100E" strokeWidth="5" />
          <circle cx="155" cy="116" r="41" fill={palette.eyeIrisInner} />
          <circle cx="155" cy="116" r="23" fill="#0D1514" />
          <circle cx="139" cy="100" r="10" fill="#F5F8F4" />
          <circle cx="170" cy="130" r="4.8" fill="#F5F8F4" fillOpacity="0.9" />
        </g>

        {mood === 'relax' && !blinking && (
          <path
            d="M25 32H285V90C244 76 198 72 155 72C112 72 66 76 25 90V32Z"
            fill={palette.overlayBg}
            stroke="#08100E"
            strokeWidth="5"
          />
        )}

        {blinking && <rect x="25" y="32" width="260" height="168" fill={palette.overlayBg} />}

        <ellipse cx="64" cy="146" rx="14" ry="8" fill={palette.eyeWarm} fillOpacity="0.48" />
        <ellipse cx="246" cy="146" rx="14" ry="8" fill={palette.eyeWarm} fillOpacity="0.48" />
      </g>

      <path
        d="M35 116C62 56 112 38 155 38C198 38 248 56 275 116C248 176 198 194 155 194C112 194 62 176 35 116Z"
        stroke="#08100E"
        strokeWidth="6"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
