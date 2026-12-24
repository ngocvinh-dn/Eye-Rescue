import { execFile } from 'child_process'
import { app } from 'electron'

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
