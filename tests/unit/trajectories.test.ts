import { describe, expect, it } from 'vitest'
import { EXERCISE_ORDER, EXERCISES } from '@shared/constants'
import { evaluateTrajectory, sampleTrajectoryPath } from '@shared/trajectories'

describe('Trajectory Engine', () => {
  it('keeps normalized coordinates strictly within [-1, 1] across all 6 exercises', () => {
    for (const id of EXERCISE_ORDER) {
      for (let step = 0; step <= 100; step++) {
        const p = step / 100
        const pt = evaluateTrajectory(id, p)
        expect(Number.isFinite(pt.nx)).toBe(true)
        expect(Number.isFinite(pt.ny)).toBe(true)
        expect(pt.nx).toBeGreaterThanOrEqual(-1)
        expect(pt.nx).toBeLessThanOrEqual(1)
        expect(pt.ny).toBeGreaterThanOrEqual(-1)
        expect(pt.ny).toBeLessThanOrEqual(1)
      }
    }
  })

  it('flips reversed flag at p = 0.5 for two-way exercises only', () => {
    for (const id of EXERCISE_ORDER) {
      const beforeHalf = evaluateTrajectory(id, 0.25)
      const afterHalf = evaluateTrajectory(id, 0.75)
      expect(beforeHalf.reversed).toBe(false)
      expect(afterHalf.reversed).toBe(EXERCISES[id].hasReverseHalf)
    }
  })

  it('has no teleport discontinuity across p = 0.5 for zigzag and spiral', () => {
    for (const id of ['circle', 'zigzag', 'spiral'] as const) {
      const a = evaluateTrajectory(id, 0.499)
      const b = evaluateTrajectory(id, 0.501)
      const jump = Math.hypot(b.nx - a.nx, b.ny - a.ny)
      expect(jump).toBeLessThan(0.12)
    }
  })

  it('generates non-empty path samples for every exercise', () => {
    for (const id of EXERCISE_ORDER) {
      const pts = sampleTrajectoryPath(id)
      expect(pts.length).toBeGreaterThanOrEqual(2)
    }
  })
})
