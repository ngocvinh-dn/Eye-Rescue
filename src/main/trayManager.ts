import { Menu, Tray } from 'electron'
import type { AppSettings, TimerSnapshot } from '@shared/types'
import { createTrayNativeImage } from './trayIcon'

export interface TrayActions {
  onShowDashboard: () => void
  onStartBreakNow: () => void
  onSnooze: () => void
  onTogglePause: () => void
  onQuit: () => void
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatStatusLabel(snapshot: TimerSnapshot): string {
  switch (snapshot.phase) {
    case 'running':
      return `Còn ${formatClock(snapshot.remainingSeconds)} đến giờ nghỉ`
    case 'prompt_waiting':
      return 'Đến giờ nghỉ mắt — đang chờ bạn bắt đầu'
    case 'pre_break':
      return `Sắp nghỉ mắt sau ${snapshot.preBreakSecondsLeft ?? 0}s`
    case 'break_active':
      return 'Đang trong phiên nghỉ mắt'
    case 'paused':
      return `Đang tạm dừng (${formatClock(snapshot.remainingSeconds)})`
    case 'idle_paused':
      return 'Tạm dừng vì rời máy'
    case 'deferred_fullscreen':
      return 'Đang hoãn (ứng dụng toàn màn hình)'
  }
}

export class TrayManager {
  private tray: Tray | null = null
  private lastMenuSignature = ''
  private readonly actions: TrayActions

  constructor(actions: TrayActions) {
    this.actions = actions
  }

  public init(snapshot: TimerSnapshot, settings: AppSettings): void {
    if (this.tray) return
    this.tray = new Tray(createTrayNativeImage())
    this.tray.on('double-click', () => {
      this.actions.onShowDashboard()
    })
    this.update(snapshot, settings)
  }

  public update(snapshot: TimerSnapshot, settings: AppSettings): void {
    if (!this.tray) return
    const statusLabel = formatStatusLabel(snapshot)
    this.tray.setToolTip(`Eye Rescue — ${statusLabel}`)

    // Rebuild menu only when phase, minute bucket, or snooze duration changes.
    const minuteBucket = Math.floor(snapshot.remainingSeconds / 60)
    const signature = `${snapshot.phase}:${minuteBucket}:${settings.snoozeMinutes}:${settings.strictMode}`
    if (signature === this.lastMenuSignature) return
    this.lastMenuSignature = signature

    const isPaused = snapshot.phase === 'paused'
    const isBreak = snapshot.phase === 'break_active'
    const canSnooze = !(isBreak && settings.strictMode)

    const menu = Menu.buildFromTemplate([
      { label: statusLabel, enabled: false },
      { type: 'separator' },
      {
        label: 'Nghỉ ngay',
        enabled: !isBreak,
        click: () => this.actions.onStartBreakNow()
      },
      {
        label: `Hoãn ${settings.snoozeMinutes} phút`,
        enabled: canSnooze,
        click: () => this.actions.onSnooze()
      },
      {
        label: isPaused ? 'Tiếp tục bộ đếm' : 'Tạm dừng',
        enabled: !isBreak,
        click: () => this.actions.onTogglePause()
      },
      { type: 'separator' },
      {
        label: 'Mở Dashboard & Cài đặt',
        click: () => this.actions.onShowDashboard()
      },
      {
        label: 'Thoát hoàn toàn',
        click: () => this.actions.onQuit()
      }
    ])

    this.tray.setContextMenu(menu)
  }

  public destroy(): void {
    if (this.tray) {
      this.tray.destroy()
      this.tray = null
    }
  }
}
