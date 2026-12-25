import {
  app,
  BrowserWindow,
  globalShortcut,
  powerMonitor,
  screen,
  session,
  type BrowserWindowConstructorOptions
} from 'electron'
import { join } from 'path'
import { EMERGENCY_EXIT_ACCELERATOR, IPC_CHANNELS } from '@shared/constants'
import type { AppSettings, BreakSession, DashboardTabId, TimerSnapshot } from '@shared/types'
import { registerIpcHandlers } from './ipcHandlers'
import {
  isWindowsFullscreenAppActive,
  performAppUninstall,
  syncLaunchAtStartup
} from './osIntegration'
import { SettingsStore } from './settingsStore'
import { SoundStore } from './soundStore'
import { TimerEngine } from './timerEngine'
import { createTrayNativeImage } from './trayIcon'
import { TrayManager } from './trayManager'

const isTestMode = Boolean(process.env.EYE_RESCUE_TEST_USER_DATA)
if (process.env.EYE_RESCUE_TEST_USER_DATA) {
  app.setPath('userData', process.env.EYE_RESCUE_TEST_USER_DATA)
}

const hasSingleInstanceLock = isTestMode ? true : app.requestSingleInstanceLock()
if (!hasSingleInstanceLock) {
  app.quit()
}

let dashboardWindow: BrowserWindow | null = null
let toastWindow: BrowserWindow | null = null
let overlayWindow: BrowserWindow | null = null
let tickInterval: NodeJS.Timeout | null = null
let isQuitting = false

let settingsStore: SettingsStore
let soundStore: SoundStore
let timerEngine: TimerEngine
let trayManager: TrayManager

const PRELOAD_PATH = join(__dirname, '../preload/index.js')
const RENDERER_INDEX = join(__dirname, '../renderer/index.html')

function baseWebPreferences(): NonNullable<BrowserWindowConstructorOptions['webPreferences']> {
  return {
    preload: PRELOAD_PATH,
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    spellcheck: false
  }
}

function isAllowedAppUrl(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl)
    if (process.env.ELECTRON_RENDERER_URL) {
      const devOrigin = new URL(process.env.ELECTRON_RENDERER_URL).origin
      if (parsed.origin === devOrigin) return true
    }
    return parsed.protocol === 'file:'
  } catch {
    return false
  }
}

function hardenWebContents(win: BrowserWindow): void {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedAppUrl(url)) {
      event.preventDefault()
    }
  })
  win.webContents.on('will-attach-webview', (event) => {
    event.preventDefault()
  })
}

function loadRoute(win: BrowserWindow, hash: 'dashboard' | 'toast' | 'overlay'): void {
  hardenWebContents(win)
  if (process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}#${hash}`)
  } else {
    void win.loadFile(RENDERER_INDEX, { hash })
  }
}

function broadcast(channel: string, payload: unknown): void {
  for (const win of [dashboardWindow, toastWindow, overlayWindow]) {
    if (win && !win.isDestroyed()) {
      win.webContents.send(channel, payload)
    }
  }
}

function createDashboardWindow(startHidden: boolean): BrowserWindow {
  const win = new BrowserWindow({
    width: 920,
    height: 680,
    minWidth: 780,
    minHeight: 580,
    show: false,
    title: 'Eye Rescue',
    icon: createTrayNativeImage(),
    autoHideMenuBar: true,
    backgroundColor: '#f5f8f4',
    webPreferences: baseWebPreferences()
  })

  win.on('close', (event) => {
    if (!isQuitting && !isTestMode) {
      event.preventDefault()
      win.hide()
    }
  })

  win.once('ready-to-show', () => {
    if (!startHidden) {
      win.show()
    }
  })

  win.on('closed', () => {
    dashboardWindow = null
  })

  loadRoute(win, 'dashboard')
  return win
}

const TOAST_WIDTH = 392
const TOAST_COMPACT_HEIGHT = 196
const TOAST_EXPANDED_HEIGHT = 326

function showDashboard(tab?: DashboardTabId): void {
  if (!dashboardWindow || dashboardWindow.isDestroyed()) {
    const win = createDashboardWindow(false)
    dashboardWindow = win
    if (tab) {
      win.webContents.once('did-finish-load', () => {
        if (!win.isDestroyed()) {
          win.webContents.send(IPC_CHANNELS.EVENT_NAVIGATE_TAB, tab)
        }
      })
    }
    return
  }
  if (dashboardWindow.isMinimized()) {
    dashboardWindow.restore()
  }
  dashboardWindow.show()
  dashboardWindow.focus()
  if (tab) {
    dashboardWindow.webContents.send(IPC_CHANNELS.EVENT_NAVIGATE_TAB, tab)
  }
}

function setToastExpanded(expanded: boolean): void {
  if (!toastWindow || toastWindow.isDestroyed()) return
  const targetHeight = expanded ? TOAST_EXPANDED_HEIGHT : TOAST_COMPACT_HEIGHT
  const bounds = toastWindow.getBounds()
  if (bounds.height === targetHeight && bounds.width === TOAST_WIDTH) return

  const workArea = screen.getDisplayMatching(bounds).workArea
  const bottomAnchor = bounds.y + bounds.height
  const nextY = Math.max(workArea.y + 16, bottomAnchor - targetHeight)

  toastWindow.setResizable(true)
  toastWindow.setBounds({
    x: bounds.x,
    y: nextY,
    width: TOAST_WIDTH,
    height: targetHeight
  })
  toastWindow.setResizable(false)
}

function showPreBreakToast(): void {
  if (toastWindow && !toastWindow.isDestroyed()) {
    if (!toastWindow.isVisible()) {
      toastWindow.showInactive()
    }
    return
  }

  const workArea = screen.getPrimaryDisplay().workArea
  const width = TOAST_WIDTH
  const height = TOAST_COMPACT_HEIGHT
  const marginRight = 24
  const marginBottom = 56

  const win = new BrowserWindow({
    width,
    height,
    x: workArea.x + workArea.width - width - marginRight,
    y: Math.max(workArea.y + 16, workArea.y + workArea.height - height - marginBottom),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    thickFrame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    webPreferences: baseWebPreferences()
  })

  win.setAlwaysOnTop(true, 'floating')
  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.showInactive()
    }
  })
  win.on('closed', () => {
    toastWindow = null
  })

  toastWindow = win
  loadRoute(win, 'toast')
}

function closePreBreakToast(): void {
  if (toastWindow && !toastWindow.isDestroyed()) {
    toastWindow.close()
    toastWindow = null
  }
}

function registerEmergencyShortcut(): void {
  try {
    globalShortcut.register(EMERGENCY_EXIT_ACCELERATOR, () => {
      if (timerEngine.getActiveSession()) {
        timerEngine.skipBreak('emergency')
      }
    })
  } catch {
    // Fallback handled by overlay before-input-event listener.
  }
}

function unregisterEmergencyShortcut(): void {
  try {
    globalShortcut.unregister(EMERGENCY_EXIT_ACCELERATOR)
  } catch {
    // Ignore when already unregistered.
  }
}

function showBreakOverlay(session: BreakSession): void {
  closePreBreakToast()

  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send(IPC_CHANNELS.EVENT_BREAK_SESSION_CHANGED, session)
    overlayWindow.show()
    overlayWindow.focus()
    return
  }

  const primaryBounds = screen.getPrimaryDisplay().bounds
  const win = new BrowserWindow({
    x: primaryBounds.x,
    y: primaryBounds.y,
    width: primaryBounds.width,
    height: primaryBounds.height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#08100e',
    webPreferences: baseWebPreferences()
  })

  win.setAlwaysOnTop(true, 'screen-saver')

  // Guard against Alt+F4 / close while in scheduled Strict Mode.
  win.on('close', (event) => {
    const active = timerEngine.getActiveSession()
    if (!isQuitting && active && active.mode === 'scheduled' && active.strictMode) {
      event.preventDefault()
    }
  })

  win.webContents.on('before-input-event', (event, input) => {
    const active = timerEngine.getActiveSession()
    if (!active) return

    const isEmergency =
      input.type === 'keyDown' &&
      input.control &&
      input.shift &&
      input.alt &&
      (input.code === 'KeyE' || input.key.toLowerCase() === 'e')

    if (isEmergency) {
      event.preventDefault()
      timerEngine.skipBreak('emergency')
      return
    }

    if (active.mode === 'scheduled' && active.strictMode) {
      const blockedAltF4 = input.alt && input.key === 'F4'
      const blockedEscape = input.key === 'Escape'
      if (blockedAltF4 || blockedEscape) {
        event.preventDefault()
      }
    }
  })

  // Watchdog recovery if renderer crashes mid-break.
  win.webContents.on('render-process-gone', () => {
    if (timerEngine.getActiveSession()) {
      timerEngine.skipBreak('emergency')
    }
  })

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.show()
      win.focus()
    }
  })

  win.on('closed', () => {
    overlayWindow = null
    unregisterEmergencyShortcut()
  })

  overlayWindow = win
  registerEmergencyShortcut()
  loadRoute(win, 'overlay')
}

function closeBreakOverlay(): void {
  unregisterEmergencyShortcut()
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    const win = overlayWindow
    overlayWindow = null
    win.destroy()
  }
}

function handleSnapshotUpdate(snapshot: TimerSnapshot): void {
  const settings = settingsStore.get()
  trayManager.update(snapshot, settings)
  broadcast(IPC_CHANNELS.EVENT_TIMER_TICK, snapshot)

  if (snapshot.phase === 'prompt_waiting' || snapshot.phase === 'pre_break') {
    showPreBreakToast()
  } else {
    closePreBreakToast()
  }
}

function handleBreakSessionChanged(session: BreakSession | null): void {
  broadcast(IPC_CHANNELS.EVENT_BREAK_SESSION_CHANGED, session)
  if (session) {
    showBreakOverlay(session)
  } else {
    closeBreakOverlay()
  }
}

function handleSettingsChanged(): void {
  const updated: AppSettings = settingsStore.get()
  syncLaunchAtStartup(updated.launchAtStartup)
  broadcast(IPC_CHANNELS.EVENT_SETTINGS_CHANGED, updated)
  trayManager.update(timerEngine.getSnapshot(), updated)
}

if (hasSingleInstanceLock) {
  app.on('second-instance', () => {
    showDashboard()
  })

  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
      callback(false)
    })

    const userDataDir = app.getPath('userData')
    const settingsPath = join(userDataDir, 'settings.json')
    settingsStore = new SettingsStore(settingsPath)
    soundStore = new SoundStore(userDataDir)
    const { settings, recovered } = settingsStore.load()
    syncLaunchAtStartup(settings.launchAtStartup)

    trayManager = new TrayManager({
      onShowDashboard: () => showDashboard(),
      onStartBreakNow: () => {
        timerEngine.openPromptNow()
      },
      onSnooze: () => {
        timerEngine.snooze()
      },
      onTogglePause: () => {
        const phase = timerEngine.getSnapshot().phase
        if (phase === 'paused') {
          timerEngine.resume()
        } else {
          timerEngine.pause()
        }
      },
      onQuit: () => {
        isQuitting = true
        app.quit()
      }
    })

    timerEngine = new TimerEngine({
      initialSettings: settings,
      checkFullscreen: () => isWindowsFullscreenAppActive(1500),
      onSnapshot: handleSnapshotUpdate,
      onBreakSessionChanged: handleBreakSessionChanged,
      onPersistRotation: (patch) => {
        settingsStore.update(patch)
      }
    })

    registerIpcHandlers({
      settingsStore,
      soundStore,
      timerEngine,
      settingsRecovered: recovered,
      getDashboardWindow: () => dashboardWindow,
      onSettingsUpdated: handleSettingsChanged,
      onMinimizeToTray: () => {
        if (dashboardWindow && !dashboardWindow.isDestroyed()) {
          dashboardWindow.hide()
        }
      },
      onOpenDashboard: (tab) => {
        showDashboard(tab)
      },
      onSetToastExpanded: (expanded) => {
        setToastExpanded(expanded)
      },
      onUninstallApp: () => {
        soundStore.removeAllSounds()
        return performAppUninstall(userDataDir, () => {
          isQuitting = true
          app.quit()
        })
      }
    })

    trayManager.init(timerEngine.getSnapshot(), settings)

    const startHidden = process.argv.includes('--hidden')
    dashboardWindow = createDashboardWindow(startHidden)

    powerMonitor.on('lock-screen', () => timerEngine.handleSystemLockOrSuspend())
    powerMonitor.on('suspend', () => timerEngine.handleSystemLockOrSuspend())
    powerMonitor.on('unlock-screen', () => timerEngine.handleSystemUnlockOrResume())
    powerMonitor.on('resume', () => timerEngine.handleSystemUnlockOrResume())

    tickInterval = setInterval(() => {
      try {
        const idleSeconds = powerMonitor.getSystemIdleTime()
        timerEngine.handleIdleSeconds(idleSeconds)
      } catch {
        // Ignore idle query error on unsupported environments.
      }
      void timerEngine.tick()
    }, 1000)
  })

  app.on('before-quit', () => {
    isQuitting = true
    if (tickInterval) {
      clearInterval(tickInterval)
      tickInterval = null
    }
    unregisterEmergencyShortcut()
    closePreBreakToast()
    closeBreakOverlay()
    trayManager?.destroy()
  })

  app.on('window-all-closed', () => {
    // Keep app running in Windows System Tray unless explicitly quitting.
    if (isQuitting || isTestMode) {
      app.quit()
    }
  })
}
