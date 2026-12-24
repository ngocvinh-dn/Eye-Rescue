import { useMemo } from 'react'
import { EXERCISES } from '@shared/constants'
import { THEMES } from '@shared/themes'
import { sampleTrajectoryPath } from '@shared/trajectories'
import type { ExerciseId, ThemeId, TrajectoryPoint } from '@shared/types'

interface TrajectoryGuideSVGProps {
  exerciseId: ExerciseId
  point: TrajectoryPoint
  themeId?: ThemeId
  guideMarker?: string
}

const VIEW_W = 460
const VIEW_H = 190
const CX = VIEW_W / 2
const CY = VIEW_H / 2

function mapToSvg(exerciseId: ExerciseId, nx: number, ny: number): { x: number; y: number } {
  const isCircular = exerciseId === 'circle' || exerciseId === 'spiral'
  const rx = isCircular ? 66 : 165
  const ry = isCircular ? 66 : 58
  return {
    x: CX + nx * rx,
    y: CY + ny * ry
  }
}

interface ArrowMarker {
  x: number
  y: number
  angleDeg: number
}

function computeDirectionArrows(
  exerciseId: ExerciseId,
  points: Array<{ x: number; y: number }>,
  reversed: boolean
): ArrowMarker[] {
  if (points.length < 2) return []

  if (exerciseId === 'horizontal') {
    return [
      { x: CX - 115, y: CY, angleDeg: 180 },
      { x: CX + 115, y: CY, angleDeg: 0 }
    ]
  }

  if (exerciseId === 'vertical') {
    return [
      { x: CX, y: CY - 34, angleDeg: -90 },
      { x: CX, y: CY + 34, angleDeg: 90 }
    ]
  }

  const fractions =
    exerciseId === 'figure8'
      ? [0.16, 0.42, 0.66, 0.92]
      : exerciseId === 'zigzag'
        ? [0.25, 0.58, 0.85]
        : [0.22, 0.56, 0.84]

  return fractions.map((frac) => {
    const idx = Math.min(points.length - 2, Math.max(0, Math.floor(frac * (points.length - 1))))
    const a = points[idx]
    const b = points[idx + 1]
    const dx = reversed ? a.x - b.x : b.x - a.x
    const dy = reversed ? a.y - b.y : b.y - a.y
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      angleDeg
    }
  })
}

export function TrajectoryGuideSVG({
  exerciseId,
  point,
  themeId = 'sage',
  guideMarker = 'dot'
}: TrajectoryGuideSVGProps) {
  const palette = THEMES[themeId]

  const { pathD, arrows } = useMemo(() => {
    const rawPts = sampleTrajectoryPath(exerciseId, 160)
    const svgPts = rawPts.map((pt) => mapToSvg(exerciseId, pt.nx, pt.ny))
    const d = svgPts
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ')

    return {
      pathD: d,
      arrows: computeDirectionArrows(exerciseId, svgPts, point.reversed)
    }
  }, [exerciseId, point.reversed])

  const dot = mapToSvg(exerciseId, point.nx, point.ny)
  const showReverseBadge = EXERCISES[exerciseId].hasReverseHalf && point.reversed
  const isCustomEmoji = guideMarker !== 'dot' && guideMarker.trim().length > 0

  return (
    <div
      className="relative flex w-full max-w-[540px] flex-col items-center justify-center rounded-3xl px-6 py-4 shadow-[0_12px_40px_rgba(0,0,0,0.28)]"
      style={{
        backgroundColor: palette.overlayCardBg,
        border: `1px solid ${palette.overlayCardBorder}`
      }}
    >
      {showReverseBadge && (
        <div
          className="absolute right-4 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
          style={{
            border: `1px solid ${palette.eyeWarm}55`,
            backgroundColor: `${palette.eyeWarm}22`,
            color: palette.eyeWarm
          }}
        >
          <span>Đổi chiều ↺</span>
        </div>
      )}

      <div className="relative aspect-[460/190] w-full max-w-[460px]">
        <svg
          className="h-full w-full"
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={`Quỹ đạo bài tập ${EXERCISES[exerciseId].label}`}
        >
          <defs>
            <filter id="er-dot-glow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <path
            d={pathD}
            stroke={palette.trackGlow}
            strokeOpacity="0.48"
            strokeWidth="14"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <path
            d={pathD}
            stroke={palette.trackDash}
            strokeWidth="3"
            strokeDasharray="8 8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {arrows.map((arrow, idx) => (
            <g
              key={idx}
              transform={`translate(${arrow.x.toFixed(1)}, ${arrow.y.toFixed(1)}) rotate(${arrow.angleDeg.toFixed(1)})`}
            >
              <path
                d="M -6 -6 L 4 0 L -6 6"
                stroke={palette.trackArrow}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          ))}

          {/* Luminous dot OR soft ambient halo under HTML emoji marker */}
          {isCustomEmoji ? (
            <circle
              cx={dot.x}
              cy={dot.y}
              r="14"
              fill={palette.eyeWarm}
              fillOpacity="0.26"
              filter="url(#er-dot-glow)"
            />
          ) : (
            <g data-testid="guide-dot-marker" filter="url(#er-dot-glow)">
              <circle cx={dot.x} cy={dot.y} r="13" fill={palette.eyeWarm} fillOpacity="0.28" />
              <circle cx={dot.x} cy={dot.y} r="8.5" fill={palette.eyeWarm} stroke="#08100E" strokeWidth="2.5" />
              <circle cx={dot.x} cy={dot.y} r="3.5" fill="#FFF7EC" />
            </g>
          )}
        </svg>

        {/* Crisp native HiDPI HTML color-emoji overlay (immune to SVG fill="none" inheritance) */}
        {isCustomEmoji && (
          <span
            data-testid="guide-emoji-marker"
            aria-hidden="true"
            className="pointer-events-none absolute select-none leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
            style={{
              left: `${(dot.x / VIEW_W) * 100}%`,
              top: `${(dot.y / VIEW_H) * 100}%`,
              transform: 'translate(-50%, -50%)',
              fontSize: '22px',
              fontFamily: '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'
            }}
          >
            {guideMarker}
          </span>
        )}
      </div>
    </div>
  )
}
