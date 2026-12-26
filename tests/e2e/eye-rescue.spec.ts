import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { BREAK_QUOTES } from '../../src/shared/constants'

const MAIN_ENTRY = resolve(__dirname, '../../out/main/index.js')

interface LaunchedApp {
  app: ElectronApplication
  dashboard: Page
  userDataDir: string
  close: () => Promise<void>
}

async function launchEyeRescue(existingUserDataDir?: string): Promise<LaunchedApp> {
  const userDataDir = existingUserDataDir ?? mkdtempSync(join(tmpdir(), 'eye-rescue-e2e-'))
  const ownsDir = !existingUserDataDir

  const app = await electron.launch({
    args: [MAIN_ENTRY],
    env: {
      ...process.env,
      EYE_RESCUE_TEST_USER_DATA: userDataDir,
      EYE_RESCUE_DISABLE_WIN32: '1'
    }
  })

  const dashboard = await app.firstWindow()
  await dashboard.waitForLoadState('domcontentloaded')

  return {
    app,
    dashboard,
    userDataDir,
    close: async () => {
      await app.close()
      if (ownsDir) {
        rmSync(userDataDir, { recursive: true, force: true })
      }
    }
  }
}

async function waitForHashWindow(app: ElectronApplication, hash: 'overlay' | 'toast'): Promise<Page> {
  const existing = app.windows().find((w) => w.url().includes(`#${hash}`))
  if (existing) {
    await existing.waitForLoadState('domcontentloaded')
    return existing
  }

  const page = await app.waitForEvent('window', {
    predicate: (w) => w.url().includes(`#${hash}`),
    timeout: 10_000
  })
  await page.waitForLoadState('domcontentloaded')
  return page
}

test.describe('Eye Rescue v1.1.3 E2E', () => {
  test('dashboard loads with default 1.5x speed, controls timer, and persists one of the 5 color themes across restart', async () => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'eye-rescue-persist-'))
    try {
      const first = await launchEyeRescue(userDataDir)
      try {
        await expect(first.dashboard.getByRole('heading', { name: 'Eye Rescue' })).toBeVisible()
        await expect(first.dashboard.getByRole('button', { name: 'Nghỉ ngay' })).toBeVisible()
        await expect(first.dashboard.getByText('1.5x')).toBeVisible()

        // Pause & resume timer
        await first.dashboard.getByRole('button', { name: 'Tạm dừng' }).click()
        await expect(first.dashboard.getByRole('button', { name: 'Tiếp tục' })).toBeVisible()
        await first.dashboard.getByRole('button', { name: 'Tiếp tục' }).click()
        await expect(first.dashboard.getByRole('button', { name: 'Tạm dừng' })).toBeVisible()

        // Switch theme to Twilight Lavender
        await first.dashboard.getByRole('button', { name: 'Chọn theme Twilight Lavender' }).click()
        await expect(first.dashboard.getByTestId('active-theme-name')).toHaveText('Twilight Lavender')
        expect(existsSync(join(userDataDir, 'settings.json'))).toBe(true)
      } finally {
        await first.app.close()
      }

      // Relaunch and confirm persistence
      const second = await launchEyeRescue(userDataDir)
      try {
        await expect(second.dashboard.getByTestId('active-theme-name')).toHaveText('Twilight Lavender')
      } finally {
        await second.app.close()
      }
    } finally {
      rmSync(userDataDir, { recursive: true, force: true })
    }
  })

  test('unhappy path: blocks invalid settings combinations and empty deep selection', async () => {
    const instance = await launchEyeRescue()
    try {
      await instance.dashboard.getByRole('button', { name: 'Số 8 ngang' }).click()
      await expect(instance.dashboard.getByText('Chọn ít nhất 1 bài để bắt đầu')).toBeVisible()
      await expect(instance.dashboard.getByRole('button', { name: 'Tập bài đã chọn' })).toBeDisabled()

      await instance.dashboard.getByRole('button', { name: 'Bộ đếm & Bài tập' }).click()
      await instance.dashboard.getByRole('switch', { name: 'Bật Bước 1 Nhìn ra xa' }).click()
      await instance.dashboard.getByRole('switch', { name: 'Bật Bước 2 Tập mắt' }).click()

      await expect(instance.dashboard.getByRole('alert')).toContainText(
        'Cần bật ít nhất Bước 1 (Nhìn ra xa) hoặc Bước 2 (Tập mắt)'
      )
    } finally {
      await instance.close()
    }
  })

  test('unhappy path: recovers cleanly when settings.json is corrupted', async () => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'eye-rescue-corrupt-'))
    writeFileSync(join(userDataDir, 'settings.json'), '{ malformed json !!!', 'utf-8')

    try {
      const instance = await launchEyeRescue(userDataDir)
      try {
        await expect(instance.dashboard.getByRole('alert')).toContainText(
          'File cài đặt trước đó bị hỏng nên đã được sao lưu và khôi phục về mặc định.'
        )
        const files = readdirSync(userDataDir)
        expect(files.some((f) => f.startsWith('settings.corrupt-'))).toBe(true)
      } finally {
        await instance.app.close()
      }
    } finally {
      rmSync(userDataDir, { recursive: true, force: true })
    }
  })

  test('CSKH corner prompt supports Bỏ qua and Bắt đầu (enters Look Away 20s directly) + Hold-to-skip 2s', async () => {
    const instance = await launchEyeRescue()
    try {
      // Trigger bottom-right CSKH widget
      await instance.dashboard.getByRole('button', { name: 'Thử thông báo góc phải' }).click()
      const toast = await waitForHashWindow(instance.app, 'toast')

      await expect(toast.getByRole('button', { name: 'Bắt đầu' })).toBeVisible()
      await expect(toast.getByRole('button', { name: 'Bỏ qua' })).toBeVisible()

      // Verify one of the 8 verbatim quotes appears inside the notification card
      const toastText = (await toast.locator('body').textContent()) ?? ''
      expect(BREAK_QUOTES.some((q) => toastText.includes(q))).toBe(true)

      // Open top-left Quick Settings inside corner card, tweak settings, and jump to full Dashboard
      await toast.getByRole('button', { name: 'Cài đặt nhanh' }).click()
      await expect(toast.getByText('CÀI ĐẶT NHANH')).toBeVisible()
      await toast.getByRole('button', { name: 'Đặt chu kỳ 30 phút' }).click()
      await toast.getByRole('button', { name: 'Đặt tốc độ 2x' }).click()
      await toast.getByRole('button', { name: 'Chọn nhanh theme Warm Apricot' }).click()

      await expect(instance.dashboard.getByTestId('active-theme-name')).toHaveText('Warm Apricot')
      await expect(instance.dashboard.getByText('2x')).toBeVisible()

      await toast.getByRole('button', { name: 'Mở cài đặt đầy đủ' }).click()
      await expect(instance.dashboard.getByRole('heading', { name: 'Tùy chỉnh bộ đếm' })).toBeVisible()

      // Return to compact notification view and dismiss with "Bỏ qua"
      await toast.getByRole('button', { name: 'Quay lại thông báo' }).click()
      await toast.getByRole('button', { name: 'Bỏ qua' }).click()
      await expect.poll(() => toast.isClosed(), { timeout: 5_000 }).toBe(true)

      // Switch back to Overview, verify 30-minute work cycle took effect, and trigger toast again
      await instance.dashboard.getByRole('button', { name: 'Tổng quan & Tập sâu' }).click()
      await expect(instance.dashboard.getByText('Chu kỳ 30 phút')).toBeVisible()

      // Trigger again and click "Bắt đầu" -> goes straight into Bước 1 Look Away 20s
      await instance.dashboard.getByRole('button', { name: 'Thử thông báo góc phải' }).click()
      const toast2 = await waitForHashWindow(instance.app, 'toast')
      await toast2.getByRole('button', { name: 'Bắt đầu' }).click()

      const overlay = await waitForHashWindow(instance.app, 'overlay')
      await expect(overlay.getByText('BƯỚC 1 • NHÌN RA XA')).toBeVisible()
      await expect(overlay.getByRole('heading', { name: 'Nhìn ra xa ngoài cửa sổ (~6m)' })).toBeVisible()

      // Early release does NOT close overlay; full 2s hold closes cleanly
      const skipBtn = overlay.getByRole('button', { name: 'Giữ 2s để bỏ qua' })
      await skipBtn.hover()
      await overlay.mouse.down()
      await overlay.waitForTimeout(350)
      await overlay.mouse.up()
      expect(overlay.isClosed()).toBe(false)

      await skipBtn.hover()
      await overlay.mouse.down()
      await expect.poll(() => overlay.isClosed(), { timeout: 5_000 }).toBe(true)
    } finally {
      await instance.close()
    }
  })

  test('runs ALL selected exercises with custom run.vn emoji marker and 0.5x-2x animation speed', async () => {
    const instance = await launchEyeRescue()
    try {
      await instance.dashboard.getByRole('button', { name: 'Bộ đếm & Bài tập' }).click()

      // Disable Step 1 so break enters Step 2 immediately
      await instance.dashboard.getByRole('switch', { name: 'Bật Bước 1 Nhìn ra xa' }).click()
      // Add Liếc ngang on top of default Xoay tròn + Số 8 ngang => 3 selected exercises
      await instance.dashboard.getByRole('button', { name: 'Liếc ngang' }).click()
      // Set animation speed to 1.5x
      await instance.dashboard.getByRole('button', { name: '1.5x', exact: true }).click()
      // Pick Facebook/run.vn butterfly emoji marker from outside Dashboard UI
      await instance.dashboard.getByRole('button', { name: 'Chọn biểu tượng dẫn đường Bươm bướm' }).click()
      await expect(instance.dashboard.getByTestId('active-guide-marker')).toHaveText('🦋')

      // Launch break from Overview
      await instance.dashboard.getByRole('button', { name: 'Tổng quan & Tập sâu' }).click()
      await instance.dashboard.getByRole('button', { name: 'Nghỉ ngay' }).click()

      const overlay = await waitForHashWindow(instance.app, 'overlay')
      await expect(overlay.getByText('BÀI TẬP • XOAY TRÒN MẮT')).toBeVisible()
      await expect(overlay.getByText('1 / 3')).toBeVisible()
      const emojiMarker = overlay.getByTestId('guide-emoji-marker')
      await expect(emojiMarker).toContainText('🦋')
      // Regression check: marker must be visibly rendered as HTML color emoji (not invisible fill="none" SVG text)
      const markerBox = await emojiMarker.boundingBox()
      expect(markerBox).not.toBeNull()
      expect(markerBox!.width).toBeGreaterThan(12)
      expect(markerBox!.height).toBeGreaterThan(12)
      const markerTag = await emojiMarker.evaluate((el) => el.tagName.toLowerCase())
      expect(markerTag).toBe('span')

      // Overlay lets user adjust animation speed live (1.5x -> 2x) but has NO marker editor
      const speedBtn = overlay.getByRole('button', { name: /Tốc độ hoạt ảnh 1\.5x/ })
      await expect(speedBtn).toBeVisible()
      await speedBtn.click()
      await expect(overlay.getByRole('button', { name: /Tốc độ hoạt ảnh 2x/ })).toBeVisible()
      await expect(overlay.getByText('Biểu tượng dẫn đường')).toHaveCount(0)

      await overlay.getByRole('button', { name: /Hoãn/ }).click()
      await expect.poll(() => overlay.isClosed(), { timeout: 5_000 }).toBe(true)
    } finally {
      await instance.close()
    }
  })

  test('deep practice "Tập đủ 6 bài" launches 6-step trajectory overlay and stops cleanly', async () => {
    const instance = await launchEyeRescue()
    try {
      await instance.dashboard.getByRole('button', { name: 'Tập đủ 6 bài' }).click()
      const overlay = await waitForHashWindow(instance.app, 'overlay')

      await expect(overlay.getByText('BÀI TẬP • XOAY TRÒN MẮT')).toBeVisible()
      await expect(overlay.getByText('1 / 6')).toBeVisible()
      await expect(overlay.getByRole('img', { name: 'Quỹ đạo bài tập Xoay tròn' })).toBeVisible()

      await overlay.getByRole('button', { name: 'Dừng tập' }).click()
      await expect.poll(() => overlay.isClosed(), { timeout: 5_000 }).toBe(true)
    } finally {
      await instance.close()
    }
  })

  test('strict mode hides skip/snooze buttons and exits only on emergency shortcut', async () => {
    const instance = await launchEyeRescue()
    try {
      await instance.dashboard
        .getByRole('switch', { name: 'Chế độ Ép nghỉ (Strict Mode)' })
        .click()
      await instance.dashboard.getByRole('button', { name: 'Nghỉ ngay' }).click()
      const overlay = await waitForHashWindow(instance.app, 'overlay')

      await expect(overlay.getByText('Chế độ Ép nghỉ đang bật')).toBeVisible()
      await expect(overlay.getByRole('button', { name: 'Giữ 2s để bỏ qua' })).toHaveCount(0)
      await expect(overlay.getByRole('button', { name: /Hoãn/ })).toHaveCount(0)

      await overlay.keyboard.press('Escape')
      await overlay.waitForTimeout(250)
      expect(overlay.isClosed()).toBe(false)

      await overlay.keyboard.press('Control+Shift+Alt+KeyE').catch(() => {})
      await expect.poll(() => overlay.isClosed(), { timeout: 5_000 }).toBe(true)
    } finally {
      await instance.close()
    }
  })

  test('randomize checkbox syncs & persists, and Step 2 fires direction-reversal and exercise-switch sound cues', async () => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'eye-rescue-v113-'))
    try {
      const instance = await launchEyeRescue(userDataDir)
      try {
        // Toggle randomize checkbox on Overview tab -> syncs with Timer tab
        const overviewCheckbox = instance.dashboard.getByRole('checkbox', {
          name: /Tập ngẫu nhiên các bài đã chọn/
        })
        await expect(overviewCheckbox).not.toBeChecked()
        await overviewCheckbox.click()
        await expect(overviewCheckbox).toBeChecked()
        await expect(instance.dashboard.getByText(/Ngẫu nhiên/)).toBeVisible()

        await instance.dashboard.getByRole('button', { name: 'Bộ đếm & Bài tập' }).click()
        const timerCheckbox = instance.dashboard.getByRole('checkbox', {
          name: /Tập ngẫu nhiên thứ tự các bài đã chọn/
        })
        await expect(timerCheckbox).toBeChecked()

        // Configure fast 10s per exercise, 2x speed, disable randomize for deterministic zigzag -> spiral sequence
        await timerCheckbox.click()
        await expect(timerCheckbox).not.toBeChecked()
        await instance.dashboard.getByRole('switch', { name: 'Bật Bước 1 Nhìn ra xa' }).click()
        await instance.dashboard.getByRole('button', { name: '2x', exact: true }).click()
        const secSlider = instance.dashboard.locator('#exercise-sec')
        await secSlider.fill('10')

        // Launch custom 2-exercise session: Zigzag (reverses every 2.5s at 2x) -> Spiral
        await instance.dashboard.getByRole('button', { name: 'Tổng quan & Tập sâu' }).click()
        await instance.dashboard.getByRole('button', { name: 'Số 8 ngang' }).click() // deselect default
        await instance.dashboard.getByRole('button', { name: 'Ziczac' }).click()
        await instance.dashboard.getByRole('button', { name: 'Xoắn ốc' }).click()
        await instance.dashboard.getByRole('button', { name: 'Tập bài đã chọn' }).click()

        const overlay = await waitForHashWindow(instance.app, 'overlay')
        const mainEl = overlay.locator('main')
        await expect(overlay.getByText('BÀI TẬP • VẼ HÌNH ZICZAC')).toBeVisible()
        await expect(overlay.getByText('1 / 2')).toBeVisible()

        // Wait for midpoint direction reversal (~2.5s) -> fires exercise-reverse cue + Đổi chiều badge
        await expect(overlay.getByText('Đổi chiều ↺')).toBeVisible({ timeout: 6_000 })
        await expect(mainEl).toHaveAttribute('data-last-sound-cue', 'exercise-reverse', {
          timeout: 3_000
        })

        // Wait for switch to exercise 2/2 (~7.5s remaining) -> fires exercise-switch cue
        await expect(overlay.getByText('2 / 2')).toBeVisible({ timeout: 12_000 })
        await expect(mainEl).toHaveAttribute('data-last-sound-cue', 'exercise-switch', {
          timeout: 3_000
        })

        await overlay.getByRole('button', { name: 'Dừng tập' }).click()
        await expect.poll(() => overlay.isClosed(), { timeout: 5_000 }).toBe(true)
      } finally {
        await instance.app.close()
      }
    } finally {
      rmSync(userDataDir, { recursive: true, force: true })
    }
  })

  test('in-app uninstall requires 2-step confirmation and cleans settings safely', async () => {
    const instance = await launchEyeRescue()
    try {
      await instance.dashboard.getByRole('button', { name: 'Nhạc, Theme & Hệ thống' }).click()
      await instance.dashboard.getByRole('button', { name: 'Gỡ cài đặt' }).click()

      await instance.dashboard.getByRole('button', { name: 'Hủy' }).click()
      expect(existsSync(join(instance.userDataDir, 'settings.json'))).toBe(true)

      await instance.dashboard.getByRole('button', { name: 'Gỡ cài đặt' }).click()
      await instance.dashboard.getByRole('button', { name: 'Xác nhận gỡ cài đặt' }).click()

      await expect(instance.dashboard.getByRole('status')).toContainText(
        'Đã tắt khởi động cùng Windows và dọn sạch dữ liệu cấu hình.'
      )
      expect(existsSync(join(instance.userDataDir, 'settings.json'))).toBe(false)
    } finally {
      await instance.close()
    }
  })
})
