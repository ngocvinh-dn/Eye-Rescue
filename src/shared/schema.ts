import { z } from 'zod'
import { BREAK_QUOTES, EXERCISE_ORDER } from './constants'
import type { AppSettings } from './types'

const exerciseIdSchema = z.enum([
  'circle',
  'horizontal',
  'vertical',
  'figure8',
  'zigzag',
  'spiral'
])

const themeModeSchema = z.enum(['light', 'dark', 'system'])

const skipReasonSchema = z.enum(['hold_skip', 'emergency', 'custom_stop'])

const baseSettingsSchema = z.object({
  schemaVersion: z.literal(1),
  workIntervalMinutes: z.number().int().min(1).max(180),
  preBreakWarningSeconds: z.number().int().min(0).max(30),
  introMessageSeconds: z.number().int().min(2).max(6),
  lookAwayEnabled: z.boolean(),
  lookAwaySeconds: z.number().int().min(10).max(60),
  exerciseEnabled: z.boolean(),
  exerciseSeconds: z.number().int().min(15).max(90),
  enabledExercises: z
    .array(exerciseIdSchema)
    .max(EXERCISE_ORDER.length)
    .refine((items) => new Set(items).size === items.length, {
      message: 'Danh sách bài tập không được trùng lặp'
    }),
  lastExerciseIndex: z.number().int().min(-1).max(EXERCISE_ORDER.length - 1),
  lastQuoteIndex: z.number().int().min(-1).max(BREAK_QUOTES.length - 1),
  strictMode: z.boolean(),
  snoozeMinutes: z.number().int().min(1).max(30),
  autoPauseOnIdle: z.boolean(),
  idleThresholdMinutes: z.number().int().min(1).max(60),
  deferOnFullscreenApp: z.boolean(),
  soundEnabled: z.boolean(),
  soundVolume: z.number().min(0).max(1),
  launchAtStartup: z.boolean(),
  theme: themeModeSchema
})

export const appSettingsSchema = baseSettingsSchema.superRefine((data, ctx) => {
  if (!data.lookAwayEnabled && !data.exerciseEnabled) {
    ctx.addIssue({
      code: 'custom',
      path: ['lookAwayEnabled'],
      message: 'Cần bật ít nhất Bước 1 (Nhìn ra xa) hoặc Bước 2 (Tập mắt)'
    })
  }
  if (data.exerciseEnabled && data.enabledExercises.length === 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['enabledExercises'],
      message: 'Cần chọn ít nhất 1 bài tập mắt khi đang bật Bước 2'
    })
  }
})

const appSettingsPatchSchema = baseSettingsSchema.partial().strict()

export const snoozeInputSchema = z
  .object({
    minutes: z.number().int().min(1).max(30).optional()
  })
  .strict()
  .optional()

export const startCustomExercisesSchema = z
  .object({
    exercises: z
      .array(exerciseIdSchema)
      .min(1, 'Chọn ít nhất 1 bài tập để bắt đầu')
      .max(EXERCISE_ORDER.length)
      .refine((items) => new Set(items).size === items.length, {
        message: 'Danh sách bài tập không được trùng lặp'
      })
  })
  .strict()

export const breakSkipInputSchema = z
  .object({
    reason: skipReasonSchema
  })
  .strict()

export const breakCompleteInputSchema = z
  .object({
    sessionId: z.string().min(1).max(128)
  })
  .strict()

export function validateMergedSettings(
  current: AppSettings,
  rawPatch: unknown
): { ok: true; data: AppSettings } | { ok: false; message: string; field?: string } {
  const patchResult = appSettingsPatchSchema.safeParse(rawPatch)
  if (!patchResult.success) {
    const issue = patchResult.error.issues[0]
    return {
      ok: false,
      message: issue?.message ?? 'Dữ liệu cài đặt không hợp lệ',
      field: issue?.path.join('.') || undefined
    }
  }

  const merged: AppSettings = {
    ...current,
    ...patchResult.data
  }

  const fullResult = appSettingsSchema.safeParse(merged)
  if (!fullResult.success) {
    const issue = fullResult.error.issues[0]
    return {
      ok: false,
      message: issue?.message ?? 'Cấu hình sau khi cập nhật không hợp lệ',
      field: issue?.path.join('.') || undefined
    }
  }

  return { ok: true, data: fullResult.data }
}
