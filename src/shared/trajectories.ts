import type { AnimationSpeed, ExerciseId, TrajectoryPoint } from './types'

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function smoothstep(t: number): number {
  const c = clamp(t, 0, 1)
  return c * c * (3 - 2 * c)
}

const ZIGZAG_VERTICES: readonly [number, number][] = [
  [-1.0, 0.72],
  [-0.667, -0.72],
  [-0.333, 0.72],
  [0.0, -0.72],
  [0.333, 0.72],
  [0.667, -0.72],
  [1.0, 0.72]
]

function evalZigzagAt(t: number): { nx: number; ny: number } {
  const segments = ZIGZAG_VERTICES.length - 1
  const scaled = clamp(t, 0, 1) * segments
  const idx = Math.min(Math.floor(scaled), segments - 1)
  const localT = smoothstep(scaled - idx)
  const [x0, y0] = ZIGZAG_VERTICES[idx]
  const [x1, y1] = ZIGZAG_VERTICES[idx + 1]
  return {
    nx: x0 + (x1 - x0) * localT,
    ny: y0 + (y1 - y0) * localT
  }
}

function pingPong(scaledProgress: number): { u: number; reversed: boolean } {
  const cycleIndex = Math.floor(scaledProgress)
  const frac = scaledProgress - cycleIndex
  const reversed = cycleIndex % 2 === 1
  return {
    u: reversed ? 1 - frac : frac,
    reversed
  }
}

/**
 * Pure single-source-of-truth trajectory function for all 6 eye exercises.
 * `speed` (0.5x..2x) scales animation motion speed independently of exercise duration,
 * while maintaining zero discontinuity across reversal boundaries.
 */
export function evaluateTrajectory(
  exerciseId: ExerciseId,
  rawProgress: number,
  speed: AnimationSpeed = 1
): TrajectoryPoint {
  const p = clamp(rawProgress, 0, 1)

  switch (exerciseId) {
    case 'circle': {
      const reversed = p >= 0.5
      const u = reversed ? (p - 0.5) * 2 : p * 2
      const halfSweep = Math.PI * 2 * (2 * speed)
      const startAngle = -Math.PI / 2
      const endAngle = startAngle + halfSweep
      const angle = reversed ? endAngle - u * halfSweep : startAngle + u * halfSweep
      return {
        nx: clamp(Math.cos(angle), -1, 1),
        ny: clamp(Math.sin(angle), -1, 1),
        reversed
      }
    }

    case 'horizontal': {
      const cycles = 4 * speed
      const nx = Math.sin(p * Math.PI * 2 * cycles)
      return {
        nx: clamp(nx, -1, 1),
        ny: 0,
        reversed: false
      }
    }

    case 'vertical': {
      const cycles = 4 * speed
      const ny = -Math.sin(p * Math.PI * 2 * cycles)
      return {
        nx: 0,
        ny: clamp(ny, -1, 1),
        reversed: false
      }
    }

    case 'figure8': {
      const loops = 3 * speed
      const theta = p * Math.PI * 2 * loops
      const nx = Math.sin(theta)
      const ny = Math.sin(2 * theta) * 0.72
      return {
        nx: clamp(nx, -1, 1),
        ny: clamp(ny, -1, 1),
        reversed: false
      }
    }

    case 'zigzag': {
      const { u, reversed } = pingPong(p * 2 * speed)
      const pt = evalZigzagAt(u)
      return {
        nx: clamp(pt.nx, -1, 1),
        ny: clamp(pt.ny, -1, 1),
        reversed
      }
    }

    case 'spiral': {
      const { u, reversed } = pingPong(p * 2 * speed)
      const turns = 2.5
      const radius = 1 - 0.86 * u
      const angle = -Math.PI / 2 + u * Math.PI * 2 * turns
      return {
        nx: clamp(Math.cos(angle) * radius, -1, 1),
        ny: clamp(Math.sin(angle) * radius, -1, 1),
        reversed
      }
    }
  }
}

/**
 * Generates normalized sample points representing the static guide curve
 * for TrajectoryGuideSVG so the visible dashed track matches the marker path exactly.
 */
export function sampleTrajectoryPath(
  exerciseId: ExerciseId,
  samples = 140
): Array<{ nx: number; ny: number }> {
  const points: Array<{ nx: number; ny: number }> = []

  if (exerciseId === 'circle') {
    for (let i = 0; i <= samples; i++) {
      const a = -Math.PI / 2 + (i / samples) * Math.PI * 2
      points.push({ nx: Math.cos(a), ny: Math.sin(a) })
    }
    return points
  }

  if (exerciseId === 'horizontal') {
    return [
      { nx: -1, ny: 0 },
      { nx: 1, ny: 0 }
    ]
  }

  if (exerciseId === 'vertical') {
    return [
      { nx: 0, ny: -1 },
      { nx: 0, ny: 1 }
    ]
  }

  if (exerciseId === 'figure8') {
    for (let i = 0; i <= samples; i++) {
      const theta = (i / samples) * Math.PI * 2
      points.push({ nx: Math.sin(theta), ny: Math.sin(2 * theta) * 0.72 })
    }
    return points
  }

  if (exerciseId === 'zigzag') {
    return ZIGZAG_VERTICES.map(([nx, ny]) => ({ nx, ny }))
  }

  for (let i = 0; i <= samples; i++) {
    const u = i / samples
    const turns = 2.5
    const radius = 1 - 0.86 * u
    const angle = -Math.PI / 2 + u * Math.PI * 2 * turns
    points.push({
      nx: Math.cos(angle) * radius,
      ny: Math.sin(angle) * radius
    })
  }
  return points
}
