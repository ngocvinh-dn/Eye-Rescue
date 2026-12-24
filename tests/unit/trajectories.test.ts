import { describe, expect, it } from 'vitest'
import { ANIMATION_SPEEDS, EXERCISE_ORDER, EXERCISES } from '@shared/constants'
import { evaluateTrajectory, sampleTrajectoryPath } from '@shared/trajectories'

describe('Trajectory Engine (with 0.5x..2x speeds)', () => {
  it('keeps normalized coordinates strictly within [-1, 1] across all 6 exercises and all 5 speeds', () => {
    for (const speed of ANIMATION_SPEEDS) {
      for (const id of EXERCISE_ORDER) {
        for (let step = 0; step <= 100; step++) {
          const p = step / 100
          const pt = evaluateTrajectory(id, p, speed)
          expect(Number.isFinite(pt.nx)).toBe(true)
          expect(Number.isFinite(pt.ny)).toBe(true)
          expect(pt.nx).toBeGreaterThanOrEqual(-1)
          expect(pt.nx).toBeLessThanOrEqual(1)
          expect(pt.ny).toBeGreaterThanOrEqual(-1)
          expect(pt.ny).toBeLessThanOrEqual(1)
        }
      }
    }
  })

  it('flips reversed flag at p = 0.5 for two-way exercises at 1x speed', () => {
    for (const id of EXERCISE_ORDER) {
      const beforeHalf = evaluateTrajectory(id, 0.25, 1)
      const afterHalf = evaluateTrajectory(id, 0.75, 1)
      expect(beforeHalf.reversed).toBe(false)
      expect(afterHalf.reversed).toBe(EXERCISES[id].hasReverseHalf)
    }
  })

  it('has zero teleport discontinuity across reversal boundaries for all speeds', () => {
    for (const speed of ANIMATION_SPEEDS) {
      for (const id of ['circle', 'zigzag', 'spiral'] as const) {
        let prev = evaluateTrajectory(id, 0, speed)
        for (let step = 1; step <= 400; step++) {
          const cur = evaluateTrajectory(id, step / 400, speed)
          const jump = Math.hypot(cur.nx - prev.nx, cur.ny - prev.ny)
          expect(jump).toBeLessThan(0.22)
          prev = cur
        }
      }
    }
  })

  it('travels more arc length at 2x speed than at 0.5x speed over the same duration', () => {
    const arcLength = (speed: 0.5 | 2): number => {
      let total = 0
      let prev = evaluateTrajectory('figure8', 0, speed)
      for (let i = 1; i <= 200; i++) {
        const cur = evaluateTrajectory('figure8', i / 200, speed)
        total += Math.hypot(cur.nx - prev.nx, cur.ny - prev.ny)
        prev = cur
      }
      return total
    }

    expect(arcLength(2)).toBeGreaterThan(arcLength(0.5) * 3)
  })

  it('generates non-empty path samples for every exercise', () => {
    for (const id of EXERCISE_ORDER) {
      const pts = sampleTrajectoryPath(id)
      expect(pts.length).toBeGreaterThanOrEqual(2)
    }
  })
})
