import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '@shared/constants'
import type {
  AppSettings,
  BreakSession,
  DashboardTabId,
  ExerciseId,
  EyeRescueApi,
  SaveTrimmedSoundInput,
  SkipReason,
  TimerSnapshot
} from '@shared/types'

const api: EyeRescueApi = {
  getState: () => ipcRenderer.invoke(IPC_CHANNELS.GET_STATE),
  updateSettings: (patch: Partial<AppSettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.UPDATE_SETTINGS, patch),
  resetSettings: () => ipcRenderer.invoke(IPC_CHANNELS.RESET_SETTINGS),
  pauseTimer: () => ipcRenderer.invoke(IPC_CHANNELS.TIMER_PAUSE),
  resumeTimer: () => ipcRenderer.invoke(IPC_CHANNELS.TIMER_RESUME),
  snoozeTimer: (minutes?: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.TIMER_SNOOZE, minutes === undefined ? undefined : { minutes }),
  dismissPrompt: () => ipcRenderer.invoke(IPC_CHANNELS.PROMPT_DISMISS),
  acceptPromptBreak: () => ipcRenderer.invoke(IPC_CHANNELS.PROMPT_ACCEPT),
  openPromptNow: () => ipcRenderer.invoke(IPC_CHANNELS.PROMPT_OPEN_NOW),
  startBreakNow: () => ipcRenderer.invoke(IPC_CHANNELS.TIMER_START_BREAK_NOW),
  startCustomExercises: (exercises: ExerciseId[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.TIMER_START_CUSTOM_EXERCISES, { exercises }),
  skipBreak: (reason: SkipReason) => ipcRenderer.invoke(IPC_CHANNELS.BREAK_SKIP, { reason }),
  completeBreak: (sessionId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.BREAK_COMPLETE, { sessionId }),
  minimizeToTray: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE_TO_TRAY),
  openDashboard: (tab?: DashboardTabId) =>
    ipcRenderer.invoke(IPC_CHANNELS.WINDOW_OPEN_DASHBOARD, tab === undefined ? undefined : { tab }),
  setToastExpanded: (expanded: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.TOAST_SET_EXPANDED, { expanded }),
  uninstallApp: () => ipcRenderer.invoke(IPC_CHANNELS.APP_UNINSTALL),
  pickAudioFile: () => ipcRenderer.invoke(IPC_CHANNELS.SOUND_PICK_FILE),
  saveTrimmedSound: (input: SaveTrimmedSoundInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.SOUND_SAVE_TRIMMED, input),
  deleteCustomSound: (soundId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SOUND_DELETE, { soundId }),
  readCustomSoundDataUrl: (soundId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SOUND_READ_DATA_URL, { soundId }),

  onTimerTick: (listener: (snapshot: TimerSnapshot) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, snapshot: TimerSnapshot): void => {
      listener(snapshot)
    }
    ipcRenderer.on(IPC_CHANNELS.EVENT_TIMER_TICK, wrapped)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.EVENT_TIMER_TICK, wrapped)
    }
  },

  onSettingsChanged: (listener: (settings: AppSettings) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, settings: AppSettings): void => {
      listener(settings)
    }
    ipcRenderer.on(IPC_CHANNELS.EVENT_SETTINGS_CHANGED, wrapped)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.EVENT_SETTINGS_CHANGED, wrapped)
    }
  },

  onBreakSessionChanged: (listener: (session: BreakSession | null) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, session: BreakSession | null): void => {
      listener(session)
    }
    ipcRenderer.on(IPC_CHANNELS.EVENT_BREAK_SESSION_CHANGED, wrapped)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.EVENT_BREAK_SESSION_CHANGED, wrapped)
    }
  },

  onNavigateTab: (listener: (tab: DashboardTabId) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, tab: DashboardTabId): void => {
      listener(tab)
    }
    ipcRenderer.on(IPC_CHANNELS.EVENT_NAVIGATE_TAB, wrapped)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.EVENT_NAVIGATE_TAB, wrapped)
    }
  }
}

contextBridge.exposeInMainWorld('eyeRescue', api)
