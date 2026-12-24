import { execFile, spawn } from 'child_process'
import { existsSync, rmSync } from 'fs'
import { dirname, join } from 'path'
import { app, shell } from 'electron'
import type { IpcResult, UninstallResult } from '@shared/types'

const FULLSCREEN_CHECK_PS = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class EyeRescueWinState {
  [DllImport("shell32.dll")]
  public static extern int SHQueryUserNotificationState(out int pquns);
}
"@ -ErrorAction SilentlyContinue
$state = 0
$hr = [EyeRescueWinState]::SHQueryUserNotificationState([ref]$state)
if ($hr -eq 0) { Write-Output $state } else { Write-Output 0 }
`

const CACHE_TTL_MS = 8_000
let cachedResult = false
let cachedAt = 0

/**
 * Checks whether Windows reports a fullscreen / D3D game / presentation mode app
 * using shell32.dll::SHQueryUserNotificationState.
 * Never reads window titles or screen pixels. Fails open (false) on timeout/error.
 */
export async function isWindowsFullscreenAppActive(timeoutMs = 1500): Promise<boolean> {
  if (process.platform !== 'win32' || process.env.EYE_RESCUE_DISABLE_WIN32 === '1') {
    return false
  }

  const now = Date.now()
  if (now - cachedAt < CACHE_TTL_MS) {
    return cachedResult
  }

  return new Promise<boolean>((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', FULLSCREEN_CHECK_PS],
      { timeout: timeoutMs, windowsHide: true },
      (error, stdout) => {
        if (error) {
          cachedResult = false
          cachedAt = Date.now()
          resolve(false)
          return
        }

        const state = Number.parseInt(stdout.trim(), 10)
        // 2 = QUNS_BUSY, 3 = QUNS_RUNNING_D3D_FULL_SCREEN, 4 = QUNS_PRESENTATION_MODE
        const active = state === 2 || state === 3 || state === 4
        cachedResult = active
        cachedAt = Date.now()
        resolve(active)
      }
    )
  })
}

export function syncLaunchAtStartup(enabled: boolean): void {
  if (process.platform !== 'win32' || process.env.EYE_RESCUE_TEST_USER_DATA) {
    return
  }

  try {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      args: ['--hidden']
    })
  } catch {
    // Non-fatal in unpackaged or restricted environments.
  }
}

export function performAppUninstall(
  userDataDir: string,
  onQuit: () => void
): IpcResult<UninstallResult> {
  syncLaunchAtStartup(false)

  // Clean local settings & uploaded sound clips safely.
  try {
    const settingsFile = join(userDataDir, 'settings.json')
    if (existsSync(settingsFile)) {
      rmSync(settingsFile, { force: true })
    }
    const soundsDir = join(userDataDir, 'sounds')
    if (existsSync(soundsDir)) {
      rmSync(soundsDir, { recursive: true, force: true })
    }
  } catch {
    // Best-effort cleanup; continue uninstall flow.
  }

  // Non-destructive path for development and isolated E2E runs.
  if (!app.isPackaged || process.env.EYE_RESCUE_TEST_USER_DATA) {
    return { ok: true, data: { mode: 'dev_cleanup' } }
  }

  const installDir = dirname(process.execPath)
  const nsisUninstaller = join(installDir, 'Uninstall Eye Rescue.exe')

  if (existsSync(nsisUninstaller)) {
    try {
      const child = spawn(nsisUninstaller, [], {
        detached: true,
        stdio: 'ignore'
      })
      child.unref()
      setTimeout(onQuit, 250)
      return { ok: true, data: { mode: 'nsis_launched' } }
    } catch {
      return {
        ok: false,
        error: {
          code: 'OS_INTEGRATION_ERROR',
          message: 'Không thể mở trình gỡ cài đặt Windows. Bạn có thể gỡ trong Settings → Apps.'
        }
      }
    }
  }

  // Portable build: remove app data dir, highlight the portable .exe in Explorer, then exit cleanly.
  try {
    rmSync(userDataDir, { recursive: true, force: true })
  } catch {
    // Ignore locked cache files.
  }

  const targetExe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath
  try {
    shell.showItemInFolder(targetExe)
  } catch {
    // Non-fatal if Explorer cannot be opened.
  }

  setTimeout(onQuit, 350)
  return { ok: true, data: { mode: 'portable_cleaned' } }
}
