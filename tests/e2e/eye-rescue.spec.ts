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

async function waitForOverlayPage(app: ElectronApplication): Promise<Page> {
  const existing = app.windows().find((w) => w.url().includes('#overlay'))
  if (existing) {
    await existing.waitForLoadState('domcontentloaded')
    return existing
  }

  const page = await app.waitForEvent('window', {
    predicate: (w) => w.url().includes('#overlay'),
    timeout: 10_000
  })
  await page.waitForLoadState('domcontentloaded')
  return page
}

test.describe('Eye Rescue E2E', () => {
  test('dashboard loads, controls timer, and persists dark theme across restart', async () => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'eye-rescue-persist-'))
    try {
      const first = await launchEyeRescue(userDataDir)
      try {
        await expect(first.dashboard.getByRole('heading', { name: 'Eye Rescue' })).toBeVisible()
        await expect(first.dashboard.getByRole('button', { name: 'Nghỉ ngay' })).toBeVisible()

        // Pause & resume timer
        await first.dashboard.getByRole('button', { name: 'Tạm dừng' }).click()
        await expect(first.dashboard.getByRole('button', { name: 'Tiếp tục' })).toBeVisible()
        await expect(first.dashboard.getByText('Bộ đếm đang tạm dừng')).toBeVisible()

        await first.dashboard.getByRole('button', { name: 'Tiếp tục' }).click()
        await expect(first.dashboard.getByRole('button', { name: 'Tạm dừng' })).toBeVisible()

        // Switch theme to Dark
        const themeSwitch = first.dashboard.getByRole('switch', {
          name: 'Chuyển đổi giao diện Sáng / Tối'
        })
        await themeSwitch.click()
        await expect(first.dashboard.getByText('Giao diện Tối')).toBeVisible()
        expect(existsSync(join(userDataDir, 'settings.json'))).toBe(true)
      } finally {
        await first.app.close()
      }

      // Relaunch and confirm persistence
      const second = await launchEyeRescue(userDataDir)
      try {
        await expect(second.dashboard.getByText('Giao diện Tối')).toBeVisible()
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
      // Unselect the default selected chip (Số 8 ngang) -> empty state disables button
      await instance.dashboard.getByRole('button', { name: 'Số 8 ngang' }).click()
      await expect(instance.dashboard.getByText('Chọn ít nhất 1 bài để bắt đầu')).toBeVisible()
      await expect(instance.dashboard.getByRole('button', { name: 'Tập bài đã chọn' })).toBeDisabled()

      // Navigate to Timer & Exercises tab
      await instance.dashboard.getByRole('button', { name: 'Bộ đếm & Bài tập' }).click()

      // Disabling both Step 1 and Step 2 must fail with clear Vietnamese alert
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

  test('break overlay shows single rotating quote, clean top pill, and hold-to-skip requires 2s', async () => {
    const instance = await launchEyeRescue()
    try {
      await instance.dashboard.getByRole('button', { name: 'Nghỉ ngay' }).click()
      const overlay = await waitForOverlayPage(instance.app)

      await expect(overlay.getByText('EYE RESCUE', { exact: true })).toBeVisible()
      await expect(overlay.getByText('ĐẾN GIỜ NGHỈ MẮT')).toHaveCount(0)

      // Exactly 1 quote from the 8 approved verbatim quotes is visible
      const headingText = (await overlay.getByRole('heading', { level: 1 }).textContent())?.trim()
      expect(BREAK_QUOTES).toContain(headingText)

      // Early release (350ms) does NOT close overlay
      const skipBtn = overlay.getByRole('button', { name: 'Giữ 2s để bỏ qua' })
      await expect(skipBtn).toBeVisible()
      await skipBtn.hover()
      await overlay.mouse.down()
      await overlay.waitForTimeout(350)
      await overlay.mouse.up()
      expect(overlay.isClosed()).toBe(false)

      // Full 2s hold closes overlay cleanly as soon as hold completes
      await skipBtn.hover()
      await overlay.mouse.down()
      await expect.poll(() => overlay.isClosed(), { timeout: 5_000 }).toBe(true)
    } finally {
      await instance.close()
    }
  })

  test('deep practice "Tập đủ 6 bài" launches 6-step trajectory overlay and stops cleanly', async () => {
    const instance = await launchEyeRescue()
    try {
      await instance.dashboard.getByRole('button', { name: 'Tập đủ 6 bài' }).click()
      const overlay = await waitForOverlayPage(instance.app)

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
      const overlay = await waitForOverlayPage(instance.app)

      await expect(overlay.getByText('Chế độ Ép nghỉ đang bật')).toBeVisible()
      await expect(overlay.getByRole('button', { name: 'Giữ 2s để bỏ qua' })).toHaveCount(0)
      await expect(overlay.getByRole('button', { name: /Hoãn/ })).toHaveCount(0)

      // Escape must be blocked
      await overlay.keyboard.press('Escape')
      await overlay.waitForTimeout(250)
      expect(overlay.isClosed()).toBe(false)

      // Emergency shortcut Ctrl+Shift+Alt+E exits immediately on keyDown
      await overlay.keyboard.press('Control+Shift+Alt+KeyE').catch(() => {})
      await expect.poll(() => overlay.isClosed(), { timeout: 5_000 }).toBe(true)
    } finally {
      await instance.close()
    }
  })

  test('in-app uninstall requires 2-step confirmation and cleans settings safely', async () => {
    const instance = await launchEyeRescue()
    try {
      await instance.dashboard.getByRole('button', { name: 'Chạy ngầm & Giao diện' }).click()
      await instance.dashboard.getByRole('button', { name: 'Gỡ cài đặt' }).click()

      // Step 1: Cancel keeps settings intact
      await instance.dashboard.getByRole('button', { name: 'Hủy' }).click()
      expect(existsSync(join(instance.userDataDir, 'settings.json'))).toBe(true)

      // Step 2: Confirm triggers clean removal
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
