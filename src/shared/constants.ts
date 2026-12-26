import type { AnimationSpeed, AppSettings, ExerciseId, ExerciseMetadata } from './types'

export const BREAK_QUOTES: readonly string[] = [
  'Hãy tha thứ cho đôi mắt của b',
  'Nghỉ ngơi đi !!!',
  'Đôi mắt của b sắp nộp đơn xin nghỉ việc rồi đấy ! :D',
  'Tạm tha cho cái màn hình 20 giây đi fen!',
  'Mắt chỉ có 1 cặp, hư rồi không có tiền cấy ghép Blindsight của Elon Múk đâu :))',
  'Deadline không chạy mất đâu, còn mắt của m thì có :))',
  'Cày gì cày lắm vậy fen, cho đôi mắt thở miếng coi!',
  'Đứng hình! Rời mắt khỏi màn hình ngay và luôn!'
] as const

export const EXERCISE_ORDER: readonly ExerciseId[] = [
  'circle',
  'horizontal',
  'vertical',
  'figure8',
  'zigzag',
  'spiral'
] as const

export const ANIMATION_SPEEDS: readonly AnimationSpeed[] = [0.5, 0.75, 1, 1.5, 2] as const

/**
 * Extracts a single visible grapheme (e.g. a compound emoji from run.vn) or returns 'dot'.
 */
export function normalizeGuideMarker(input: string): string {
  const trimmed = input.trim()
  if (!trimmed || trimmed === 'dot') return 'dot'
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter('vi', { granularity: 'grapheme' })
    const first = [...seg.segment(trimmed)][0]?.segment
    if (first && first.length <= 16) return first
  }
  return Array.from(trimmed)[0] ?? 'dot'
}

export interface GuideIconPreset {
  value: string
  label: string
}

/**
 * Curated Facebook / run.vn-style emoji presets for the trajectory guide marker,
 * paired with 'dot' (default glowing dot) and custom single-emoji paste support.
 */
export const GUIDE_ICON_PRESETS: readonly GuideIconPreset[] = [
  { value: 'dot', label: 'Chấm sáng mặc định' },
  { value: '✨', label: 'Lấp lánh' },
  { value: '⭐', label: 'Ngôi sao' },
  { value: '🔥', label: 'Lửa cháy' },
  { value: '❤️', label: 'Trái tim' },
  { value: '💎', label: 'Kim cương' },
  { value: '⚡', label: 'Tia sét' },
  { value: '🦋', label: 'Bươm bướm' },
  { value: '🐝', label: 'Ong chăm chỉ' },
  { value: '🐱', label: 'Mèo dễ thương' },
  { value: '🐶', label: 'Cún con' },
  { value: '🐟', label: 'Cá bơi' },
  { value: '🐸', label: 'Ếch xanh' },
  { value: '🌸', label: 'Hoa anh đào' },
  { value: '🍀', label: 'Cỏ bốn lá' },
  { value: '🌙', label: 'Mặt trăng' },
  { value: '☀️', label: 'Mặt trời' },
  { value: '🚀', label: 'Tên lửa' },
  { value: '🛸', label: 'Đĩa bay' },
  { value: '🍓', label: 'Dâu tây' },
  { value: '🍩', label: 'Bánh donut' },
  { value: '⚽', label: 'Bóng đá' },
  { value: '🎯', label: 'Hồng tâm' },
  { value: '👻', label: 'Ma dễ thương' }
] as const

export const EXERCISES: Record<ExerciseId, ExerciseMetadata> = {
  circle: {
    id: 'circle',
    label: 'Xoay tròn',
    badgeTitle: 'BÀI TẬP • XOAY TRÒN MẮT',
    instruction: 'Xoay mắt chậm theo vòng tròn, rồi xoay ngược lại',
    hasReverseHalf: true
  },
  horizontal: {
    id: 'horizontal',
    label: 'Liếc ngang',
    badgeTitle: 'BÀI TẬP • LIẾC MẮT NGANG',
    instruction: 'Liếc mắt sang phải, rồi sang trái nhịp nhàng',
    hasReverseHalf: false
  },
  vertical: {
    id: 'vertical',
    label: 'Liếc dọc',
    badgeTitle: 'BÀI TẬP • LIẾC MẮT DỌC',
    instruction: 'Liếc mắt lên trên, rồi xuống dưới nhịp nhàng',
    hasReverseHalf: false
  },
  figure8: {
    id: 'figure8',
    label: 'Số 8 ngang',
    badgeTitle: 'BÀI TẬP • VẼ HÌNH SỐ 8 NGANG',
    instruction: 'Tưởng tượng hình số 8 ngang và đưa mắt vẽ theo chậm rãi',
    hasReverseHalf: false
  },
  zigzag: {
    id: 'zigzag',
    label: 'Ziczac',
    badgeTitle: 'BÀI TẬP • VẼ HÌNH ZICZAC',
    instruction: 'Đưa mắt vẽ đường ziczac từ trái sang phải rồi ngược lại',
    hasReverseHalf: true
  },
  spiral: {
    id: 'spiral',
    label: 'Xoắn ốc',
    badgeTitle: 'BÀI TẬP • ĐẢO MẮT HÌNH XOẮN ỐC',
    instruction: 'Đảo mắt xoắn ốc từ ngoài vào trong, rồi đảo chiều ngược lại',
    hasReverseHalf: true
  }
}

export const DEFAULT_SETTINGS: AppSettings = {
  schemaVersion: 2,
  workIntervalMinutes: 20,
  preBreakWarningSeconds: 10,
  introMessageSeconds: 3,
  lookAwayEnabled: true,
  lookAwaySeconds: 20,
  exerciseEnabled: true,
  exerciseSeconds: 20,
  enabledExercises: ['circle', 'figure8'],
  randomizeExercises: false,
  animationSpeed: 1.5,
  guideMarker: 'dot',
  lastExerciseIndex: -1,
  lastQuoteIndex: -1,
  strictMode: false,
  snoozeMinutes: 5,
  autoPauseOnIdle: true,
  idleThresholdMinutes: 5,
  deferOnFullscreenApp: true,
  soundEnabled: true,
  soundVolume: 0.65,
  customSounds: [],
  selectedSoundIds: [],
  lastSoundId: null,
  launchAtStartup: true,
  theme: 'sage'
}

export const EMERGENCY_EXIT_ACCELERATOR = 'CommandOrControl+Shift+Alt+E'

export const MAX_CUSTOM_SOUND_SECONDS = 30
export const MAX_UPLOAD_AUDIO_BYTES = 25 * 1024 * 1024 // 25 MB
export const MAX_SAVED_WAV_BYTES = 6 * 1024 * 1024 // 6 MB for <=30s trimmed wav

export const IPC_CHANNELS = {
  GET_STATE: 'app:get-state',
  UPDATE_SETTINGS: 'settings:update',
  RESET_SETTINGS: 'settings:reset',
  TIMER_PAUSE: 'timer:pause',
  TIMER_RESUME: 'timer:resume',
  TIMER_SNOOZE: 'timer:snooze',
  PROMPT_DISMISS: 'prompt:dismiss',
  PROMPT_ACCEPT: 'prompt:accept',
  PROMPT_OPEN_NOW: 'prompt:open-now',
  TIMER_START_BREAK_NOW: 'timer:start-break-now',
  TIMER_START_CUSTOM_EXERCISES: 'timer:start-custom-exercises',
  BREAK_SKIP: 'break:skip',
  BREAK_COMPLETE: 'break:complete',
  WINDOW_MINIMIZE_TO_TRAY: 'window:minimize-to-tray',
  WINDOW_OPEN_DASHBOARD: 'window:open-dashboard',
  TOAST_SET_EXPANDED: 'toast:set-expanded',
  APP_UNINSTALL: 'app:uninstall',
  SOUND_PICK_FILE: 'sound:pick-file',
  SOUND_SAVE_TRIMMED: 'sound:save-trimmed',
  SOUND_DELETE: 'sound:delete',
  SOUND_READ_DATA_URL: 'sound:read-data-url',
  EVENT_TIMER_TICK: 'state:timer-tick',
  EVENT_SETTINGS_CHANGED: 'state:settings-changed',
  EVENT_BREAK_SESSION_CHANGED: 'state:break-session-changed',
  EVENT_NAVIGATE_TAB: 'window:navigate-tab'
} as const
