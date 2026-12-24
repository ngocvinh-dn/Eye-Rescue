import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { IPC_CHANNELS } from '@shared/constants'
import {
  breakCompleteInputSchema,
  breakSkipInputSchema,
  snoozeInputSchema,
  startCustomExercisesSchema
} from '@shared/schema'
import type { AppStatePayload, IpcResult, UninstallResult } from '@shared/types'
import type { SettingsStore } from './settingsStore'
import type { TimerEngine } from './timerEngine'

export interface IpcHandlerDeps {
  settingsStore: SettingsStore
  timerEngine: TimerEngine
  settingsRecovered: boolean
  onSettingsUpdated: () => void
  onMinimizeToTray: () => void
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
  const { settingsStore, timerEngine, onSettingsUpdated, onMinimizeToTray, onUninstallApp } = deps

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

  handleSecure(IPC_CHANNELS.TIMER_PAUSE, () => {
    return timerEngine.pause()
  })

  handleSecure(IPC_CHANNELS.TIMER_RESUME, () => {
    return timerEngine.resume()
  })

  handleSecure(IPC_CHANNELS.TIMER_SNOOZE, (_event, rawInput: unknown) => {
    const parsed = snoozeInputSchema.safeParse(rawInput)
    if (!parsed.success) {
      return validationError(parsed.error.issues[0]?.message ?? 'Thời gian hoãn không hợp lệ')
    }
    return timerEngine.snooze(parsed.data?.minutes)
  })

  handleSecure(IPC_CHANNELS.TIMER_START_BREAK_NOW, () => {
    return timerEngine.startBreakNow()
  })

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

  handleSecure(IPC_CHANNELS.APP_UNINSTALL, (): IpcResult<UninstallResult> => {
    return onUninstallApp()
  })
}
