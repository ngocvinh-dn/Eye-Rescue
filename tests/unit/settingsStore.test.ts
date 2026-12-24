import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '@shared/constants'
import { SettingsStore } from '@main/settingsStore'

describe('SettingsStore', () => {
  const tempDirs: string[] = []

  function makeTempStore(): { dir: string; filePath: string; store: SettingsStore } {
    const dir = mkdtempSync(join(tmpdir(), 'eye-rescue-test-'))
    tempDirs.push(dir)
    const filePath = join(dir, 'settings.json')
    return { dir, filePath, store: new SettingsStore(filePath) }
  }

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('creates default settings.json on first load', () => {
    const { store } = makeTempStore()
    const loaded = store.load()
    expect(loaded.recovered).toBe(false)
    expect(loaded.settings).toEqual(DEFAULT_SETTINGS)
  })

  it('persists valid partial updates atomically and reloads identically', () => {
    const { filePath, store } = makeTempStore()
    store.load()

    const updated = store.update({
      workIntervalMinutes: 30,
      strictMode: true,
      theme: 'dark'
    })
    expect(updated.ok).toBe(true)

    const secondStore = new SettingsStore(filePath)
    const reloaded = secondStore.load()
    expect(reloaded.recovered).toBe(false)
    expect(reloaded.settings.workIntervalMinutes).toBe(30)
    expect(reloaded.settings.strictMode).toBe(true)
    expect(reloaded.settings.theme).toBe('dark')
  })

  it('rejects disabling both lookAwayEnabled and exerciseEnabled', () => {
    const { store } = makeTempStore()
    store.load()

    const result = store.update({
      lookAwayEnabled: false,
      exerciseEnabled: false
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.code).toBe('VALIDATION_ERROR')
    }
  })

  it('rejects empty enabledExercises when exerciseEnabled is true', () => {
    const { store } = makeTempStore()
    store.load()

    const result = store.update({ enabledExercises: [] })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.code).toBe('VALIDATION_ERROR')
    }
  })

  it('recovers from corrupt JSON file and backs it up cleanly', () => {
    const { dir, filePath, store } = makeTempStore()
    writeFileSync(filePath, '{ broken json !!!', 'utf-8')

    const loaded = store.load()
    expect(loaded.recovered).toBe(true)
    expect(loaded.settings).toEqual(DEFAULT_SETTINGS)

    const files = readdirSync(dir)
    expect(files.some((f) => f.startsWith('settings.corrupt-'))).toBe(true)
  })
})
