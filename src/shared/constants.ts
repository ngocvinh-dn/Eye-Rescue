import type { AppSettings, ExerciseId, ExerciseMetadata } from './types'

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
  schemaVersion: 1,
  workIntervalMinutes: 20,
  preBreakWarningSeconds: 10,
  introMessageSeconds: 3,
  lookAwayEnabled: true,
  lookAwaySeconds: 20,
  exerciseEnabled: true,
  exerciseSeconds: 28,
  enabledExercises: [...EXERCISE_ORDER],
  lastExerciseIndex: -1,
  lastQuoteIndex: -1,
  strictMode: false,
  snoozeMinutes: 5,
  autoPauseOnIdle: true,
  idleThresholdMinutes: 5,
  deferOnFullscreenApp: true,
  soundEnabled: true,
  soundVolume: 0.65,
  launchAtStartup: true,
  theme: 'system'
}

export const EMERGENCY_EXIT_ACCELERATOR = 'CommandOrControl+Shift+Alt+E'

export const IPC_CHANNELS = {
  GET_STATE: 'app:get-state',
  UPDATE_SETTINGS: 'settings:update',
  RESET_SETTINGS: 'settings:reset',
  TIMER_PAUSE: 'timer:pause',
  TIMER_RESUME: 'timer:resume',
  TIMER_SNOOZE: 'timer:snooze',
  TIMER_START_BREAK_NOW: 'timer:start-break-now',
  TIMER_START_CUSTOM_EXERCISES: 'timer:start-custom-exercises',
  BREAK_SKIP: 'break:skip',
  BREAK_COMPLETE: 'break:complete',
  WINDOW_MINIMIZE_TO_TRAY: 'window:minimize-to-tray',
  APP_UNINSTALL: 'app:uninstall',
  EVENT_TIMER_TICK: 'state:timer-tick',
  EVENT_SETTINGS_CHANGED: 'state:settings-changed',
  EVENT_BREAK_SESSION_CHANGED: 'state:break-session-changed'
} as const
