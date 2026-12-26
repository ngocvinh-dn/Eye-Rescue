import { z } from 'zod'
import {
  BREAK_QUOTES,
  DEFAULT_SETTINGS,
  EXERCISE_ORDER,
  MAX_CUSTOM_SOUND_SECONDS,
  normalizeGuideMarker
} from './constants'
import type { AppSettings, ThemeId } from './types'

const exerciseIdSchema = z.enum([
  'circle',
  'horizontal',
  'vertical',
  'figure8',
  'zigzag',
  'spiral'
])

const themeIdSchema = z.enum(['sage', 'pine', 'sunset', 'lavender', 'ocean'])

const animationSpeedSchema = z.union([
  z.literal(0.5),
  z.literal(0.75),
  z.literal(1),
  z.literal(1.5),
  z.literal(2)
])

const skipReasonSchema = z.enum(['hold_skip', 'emergency', 'custom_stop'])

const customSoundEntrySchema = z
  .object({
    id: z.string().min(1).max(64),
    name: z.string().trim().min(1).max(80),
    fileName: z
      .string()
      .min(1)
      .max(120)
      .regex(/^[a-zA-Z0-9_-]+\.wav$/, 'Tên file âm thanh không hợp lệ'),
    durationSeconds: z.number().min(0.5).max(MAX_CUSTOM_SOUND_SECONDS + 0.5),
    createdAt: z.string().min(1).max(64)
  })
  .strict()

const guideMarkerSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .transform((val) => normalizeGuideMarker(val))

const baseSettingsSchema = z.object({
  schemaVersion: z.literal(2),
  workIntervalMinutes: z.number().int().min(1).max(180),
  preBreakWarningSeconds: z.number().int().min(0).max(30),
  introMessageSeconds: z.number().int().min(2).max(6),
  lookAwayEnabled: z.boolean(),
  lookAwaySeconds: z.number().int().min(10).max(60),
  exerciseEnabled: z.boolean(),
  exerciseSeconds: z.number().int().min(10).max(90),
  enabledExercises: z
    .array(exerciseIdSchema)
    .max(EXERCISE_ORDER.length)
    .refine((items) => new Set(items).size === items.length, {
      message: 'Danh sách bài tập không được trùng lặp'
    }),
  randomizeExercises: z.boolean(),
  animationSpeed: animationSpeedSchema,
  guideMarker: guideMarkerSchema,
  lastExerciseIndex: z.number().int().min(-1).max(EXERCISE_ORDER.length - 1),
  lastQuoteIndex: z.number().int().min(-1).max(BREAK_QUOTES.length - 1),
  strictMode: z.boolean(),
  snoozeMinutes: z.number().int().min(1).max(30),
  autoPauseOnIdle: z.boolean(),
  idleThresholdMinutes: z.number().int().min(1).max(60),
  deferOnFullscreenApp: z.boolean(),
  soundEnabled: z.boolean(),
  soundVolume: z.number().min(0).max(1),
  customSounds: z.array(customSoundEntrySchema).max(30),
  selectedSoundIds: z
    .array(z.string().min(1).max(64))
    .max(30)
    .refine((items) => new Set(items).size === items.length, {
      message: 'Danh sách nhạc đã chọn bị trùng lặp'
    }),
  lastSoundId: z.string().min(1).max(64).nullable(),
  launchAtStartup: z.boolean(),
  theme: themeIdSchema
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

export const saveTrimmedSoundInputSchema = z
  .object({
    name: z.string().trim().min(1, 'Tên bài nhạc không được trống').max(80),
    durationSeconds: z.number().min(0.5).max(MAX_CUSTOM_SOUND_SECONDS + 0.5),
    wavBase64: z.string().min(64).max(9_000_000)
  })
  .strict()

export const soundIdInputSchema = z
  .object({
    soundId: z.string().min(1).max(64)
  })
  .strict()

export const openDashboardInputSchema = z
  .object({
    tab: z.enum(['overview', 'timer', 'background']).optional()
  })
  .strict()
  .optional()

export const setToastExpandedInputSchema = z
  .object({
    expanded: z.boolean()
  })
  .strict()

function mapLegacyTheme(rawTheme: unknown): ThemeId {
  if (rawTheme === 'dark') return 'pine'
  if (
    rawTheme === 'sage' ||
    rawTheme === 'pine' ||
    rawTheme === 'sunset' ||
    rawTheme === 'lavender' ||
    rawTheme === 'ocean'
  ) {
    return rawTheme
  }
  return 'sage'
}

/**
 * Migrates v1.0.0 settings.json seamlessly into v1.1.0 schemaVersion 2 without losing preferences.
 */
export function migrateRawSettings(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return raw
  }

  const record = raw as Record<string, unknown>
  if (record.schemaVersion === 1) {
    return {
      ...DEFAULT_SETTINGS,
      ...record,
      schemaVersion: 2,
      theme: mapLegacyTheme(record.theme),
      randomizeExercises: DEFAULT_SETTINGS.randomizeExercises,
      animationSpeed: DEFAULT_SETTINGS.animationSpeed,
      guideMarker: 'dot',
      customSounds: [],
      selectedSoundIds: [],
      lastSoundId: null
    }
  }

  // Forward-compatible v2 backfill for newly added fields (e.g. v1.1.3 randomizeExercises).
  if (record.schemaVersion === 2 && record.randomizeExercises === undefined) {
    return {
      ...record,
      randomizeExercises: DEFAULT_SETTINGS.randomizeExercises
    }
  }

  return raw
}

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

  // Keep selectedSoundIds consistent with existing customSounds
  const validSoundIds = new Set(merged.customSounds.map((s) => s.id))
  merged.selectedSoundIds = merged.selectedSoundIds.filter((id) => validSoundIds.has(id))
  if (merged.lastSoundId && !validSoundIds.has(merged.lastSoundId)) {
    merged.lastSoundId = null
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
