import { ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from 'electron'
import { IPC_CHANNELS } from '@shared/constants'
import {
  breakCompleteInputSchema,
  breakSkipInputSchema,
  openDashboardInputSchema,
  saveTrimmedSoundInputSchema,
  setToastExpandedInputSchema,
  snoozeInputSchema,
  soundIdInputSchema,
  startCustomExercisesSchema
} from '@shared/schema'
import type { AppStatePayload, DashboardTabId, IpcResult, UninstallResult } from '@shared/types'
import type { SettingsStore } from './settingsStore'
import type { SoundStore } from './soundStore'
import type { TimerEngine } from './timerEngine'

export interface IpcHandlerDeps {
  settingsStore: SettingsStore
  soundStore: SoundStore
  timerEngine: TimerEngine
  settingsRecovered: boolean
  getDashboardWindow: () => BrowserWindow | null
  onSettingsUpdated: () => void
  onMinimizeToTray: () => void
  onOpenDashboard: (tab?: DashboardTabId) => void
  onSetToastExpanded: (expanded: boolean) => void
  onUninstallApp: () => IpcResult<UninstallResult>
}

function validationError<T>(message: string, field?: string): IpcResult<T> {
  return {
    ok: false,
    error: {
      code: 'VALIDATION_ERROR',
      message,
      field
    }
  }
}

function isTrustedSender(event: IpcMainInvokeEvent): boolean {
  const url = event.senderFrame?.url
  if (!url) return false
  try {
    const parsed = new URL(url)
    if (process.env.ELECTRON_RENDERER_URL) {
      const devOrigin = new URL(process.env.ELECTRON_RENDERER_URL).origin
      if (parsed.origin === devOrigin) return true
    }
    return parsed.protocol === 'file:'
  } catch {
    return false
  }
}

function unauthorizedError<T>(): IpcResult<T> {
  return {
    ok: false,
    error: {
      code: 'INVALID_STATE',
      message: 'Nguồn gọi IPC không được phép'
    }
  }
}

function handleSecure<T>(
  channel: string,
  handler: (event: IpcMainInvokeEvent, ...args: unknown[]) => IpcResult<T> | Promise<IpcResult<T>>
): void {
  ipcMain.handle(channel, (event, ...args) => {
    if (!isTrustedSender(event)) {
      return unauthorizedError<T>()
    }
    return handler(event, ...args)
  })
}

export function registerIpcHandlers(deps: IpcHandlerDeps): void {
  const {
    settingsStore,
    soundStore,
    timerEngine,
    getDashboardWindow,
    onSettingsUpdated,
    onMinimizeToTray,
    onOpenDashboard,
    onSetToastExpanded,
    onUninstallApp
  } = deps

  handleSecure(IPC_CHANNELS.GET_STATE, (): IpcResult<AppStatePayload> => {
    return {
      ok: true,
      data: {
        settings: settingsStore.get(),
        timer: timerEngine.getSnapshot(),
        breakSession: timerEngine.getActiveSession(),
        settingsRecovered: deps.settingsRecovered
      }
    }
  })

  handleSecure(IPC_CHANNELS.UPDATE_SETTINGS, (_event, rawPatch: unknown) => {
    const result = settingsStore.update(rawPatch)
    if (result.ok) {
      timerEngine.applySettings(result.data)
      onSettingsUpdated()
    }
    return result
  })

  handleSecure(IPC_CHANNELS.RESET_SETTINGS, () => {
    const result = settingsStore.reset()
    if (result.ok) {
      timerEngine.applySettings(result.data)
      onSettingsUpdated()
    }
    return result
  })

  handleSecure(IPC_CHANNELS.TIMER_PAUSE, () => timerEngine.pause())
  handleSecure(IPC_CHANNELS.TIMER_RESUME, () => timerEngine.resume())

  handleSecure(IPC_CHANNELS.TIMER_SNOOZE, (_event, rawInput: unknown) => {
    const parsed = snoozeInputSchema.safeParse(rawInput)
    if (!parsed.success) {
      return validationError(parsed.error.issues[0]?.message ?? 'Thời gian hoãn không hợp lệ')
    }
    return timerEngine.snooze(parsed.data?.minutes)
  })

  handleSecure(IPC_CHANNELS.PROMPT_DISMISS, () => timerEngine.dismissPrompt())
  handleSecure(IPC_CHANNELS.PROMPT_ACCEPT, () => timerEngine.acceptPromptBreak())
  handleSecure(IPC_CHANNELS.PROMPT_OPEN_NOW, () => timerEngine.openPromptNow())
  handleSecure(IPC_CHANNELS.TIMER_START_BREAK_NOW, () => timerEngine.startBreakNow())

  handleSecure(IPC_CHANNELS.TIMER_START_CUSTOM_EXERCISES, (_event, rawInput: unknown) => {
    const parsed = startCustomExercisesSchema.safeParse(rawInput)
    if (!parsed.success) {
      return validationError(parsed.error.issues[0]?.message ?? 'Danh sách bài tập không hợp lệ')
    }
    return timerEngine.startCustomExercises(parsed.data.exercises)
  })

  handleSecure(IPC_CHANNELS.BREAK_SKIP, (_event, rawInput: unknown) => {
    const parsed = breakSkipInputSchema.safeParse(rawInput)
    if (!parsed.success) {
      return validationError(parsed.error.issues[0]?.message ?? 'Lý do bỏ qua không hợp lệ')
    }
    return timerEngine.skipBreak(parsed.data.reason)
  })

  handleSecure(IPC_CHANNELS.BREAK_COMPLETE, (_event, rawInput: unknown) => {
    const parsed = breakCompleteInputSchema.safeParse(rawInput)
    if (!parsed.success) {
      return validationError(parsed.error.issues[0]?.message ?? 'Mã phiên nghỉ không hợp lệ')
    }
    return timerEngine.completeBreak(parsed.data.sessionId)
  })

  handleSecure(IPC_CHANNELS.WINDOW_MINIMIZE_TO_TRAY, (): IpcResult<void> => {
    onMinimizeToTray()
    return { ok: true, data: undefined }
  })

  handleSecure(IPC_CHANNELS.WINDOW_OPEN_DASHBOARD, (_event, rawInput: unknown): IpcResult<void> => {
    const parsed = openDashboardInputSchema.safeParse(rawInput)
    if (!parsed.success) {
      return validationError('Tab giao diện không hợp lệ')
    }
    onOpenDashboard(parsed.data?.tab)
    return { ok: true, data: undefined }
  })

  handleSecure(IPC_CHANNELS.TOAST_SET_EXPANDED, (_event, rawInput: unknown): IpcResult<void> => {
    const parsed = setToastExpandedInputSchema.safeParse(rawInput)
    if (!parsed.success) {
      return validationError('Trạng thái mở rộng khung thông báo không hợp lệ')
    }
    onSetToastExpanded(parsed.data.expanded)
    return { ok: true, data: undefined }
  })

  handleSecure(IPC_CHANNELS.APP_UNINSTALL, (): IpcResult<UninstallResult> => onUninstallApp())

  handleSecure(IPC_CHANNELS.SOUND_PICK_FILE, async () => {
    return soundStore.pickAudioFile(getDashboardWindow())
  })

  handleSecure(IPC_CHANNELS.SOUND_SAVE_TRIMMED, (_event, rawInput: unknown) => {
    const parsed = saveTrimmedSoundInputSchema.safeParse(rawInput)
    if (!parsed.success) {
      return validationError(parsed.error.issues[0]?.message ?? 'Dữ liệu âm thanh không hợp lệ')
    }

    const current = settingsStore.get()
    if (current.customSounds.length >= 30) {
      return validationError('Tối đa 30 bài nhạc báo nghỉ — hãy xóa bớt bài cũ trước')
    }

    const saved = soundStore.saveTrimmedWav(parsed.data)
    if (!saved.ok) return saved

    const updated = settingsStore.update({
      customSounds: [...current.customSounds, saved.data],
      selectedSoundIds: [...current.selectedSoundIds, saved.data.id]
    })
    if (updated.ok) {
      timerEngine.applySettings(updated.data)
      onSettingsUpdated()
    } else {
      soundStore.deleteSoundFile(saved.data.fileName)
    }
    return updated
  })

  handleSecure(IPC_CHANNELS.SOUND_DELETE, (_event, rawInput: unknown) => {
    const parsed = soundIdInputSchema.safeParse(rawInput)
    if (!parsed.success) {
      return validationError('Mã bài nhạc không hợp lệ')
    }

    const current = settingsStore.get()
    const target = current.customSounds.find((s) => s.id === parsed.data.soundId)
    if (!target) {
      return { ok: true, data: current }
    }

    const updated = settingsStore.update({
      customSounds: current.customSounds.filter((s) => s.id !== target.id),
      selectedSoundIds: current.selectedSoundIds.filter((id) => id !== target.id),
      lastSoundId: current.lastSoundId === target.id ? null : current.lastSoundId
    })
    if (updated.ok) {
      soundStore.deleteSoundFile(target.fileName)
      timerEngine.applySettings(updated.data)
      onSettingsUpdated()
    }
    return updated
  })

  handleSecure(IPC_CHANNELS.SOUND_READ_DATA_URL, (_event, rawInput: unknown) => {
    const parsed = soundIdInputSchema.safeParse(rawInput)
    if (!parsed.success) {
      return validationError('Mã bài nhạc không hợp lệ')
    }
    const target = settingsStore.get().customSounds.find((s) => s.id === parsed.data.soundId)
    if (!target) {
      return {
        ok: false,
        error: { code: 'STORAGE_ERROR', message: 'Không tìm thấy bài nhạc' }
      }
    }
    return soundStore.readSoundDataUrl(target.fileName)
  })
}
