import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '@shared/constants'
import { THEME_ORDER, THEMES } from '@shared/themes'
import { SettingsStore } from '@main/settingsStore'

describe('SettingsStore (v2 & migration)', () => {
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

  it('creates default v2 settings.json on first load', () => {
    const { store } = makeTempStore()
    const loaded = store.load()
    expect(loaded.recovered).toBe(false)
    expect(loaded.settings).toEqual(DEFAULT_SETTINGS)
    expect(loaded.settings.schemaVersion).toBe(2)
    expect(loaded.settings.enabledExercises).toEqual(['circle', 'figure8'])
    expect(loaded.settings.theme).toBe('sage')
    expect(loaded.settings.randomizeExercises).toBe(false)
    expect(loaded.settings.animationSpeed).toBe(1.5)
    expect(loaded.settings.guideMarker).toBe('dot')
  })

  it('backfills randomizeExercises=false cleanly for existing v1.1.2 schemaVersion 2 settings', () => {
    const { filePath, store } = makeTempStore()
    const legacyV2: Record<string, unknown> = { ...DEFAULT_SETTINGS, workIntervalMinutes: 25 }
    delete legacyV2.randomizeExercises
    writeFileSync(filePath, JSON.stringify(legacyV2), 'utf-8')

    const loaded = store.load()
    expect(loaded.recovered).toBe(false)
    expect(loaded.settings.workIntervalMinutes).toBe(25)
    expect(loaded.settings.randomizeExercises).toBe(false)
  })

  it('preserves existing v2 animationSpeed (e.g. 1x) without overwriting user preference', () => {
    const { filePath, store } = makeTempStore()
    writeFileSync(
      filePath,
      JSON.stringify({ ...DEFAULT_SETTINGS, animationSpeed: 1, theme: 'sunset' }),
      'utf-8'
    )

    const loaded = store.load()
    expect(loaded.recovered).toBe(false)
    expect(loaded.settings.animationSpeed).toBe(1)
    expect(loaded.settings.theme).toBe('sunset')
  })

  it('defines deeper #8C4A32 Warm Apricot accent and balanced toast surfaces for all 5 themes', () => {
    expect(THEMES.sunset.previewSwatches[1]).toBe('#8C4A32')
    for (const id of THEME_ORDER) {
      expect(THEMES[id].toastBg).toContain('0.96')
      expect(THEMES[id].toastGlow).toBeTruthy()
      expect(THEMES[id].toastBorder).toBeTruthy()
    }
  })

  it('persists valid partial updates including 5 themes, speed, and run.vn emoji marker', () => {
    const { filePath, store } = makeTempStore()
    store.load()

    const updated = store.update({
      workIntervalMinutes: 30,
      strictMode: true,
      randomizeExercises: true,
      theme: 'lavender',
      animationSpeed: 1.5,
      guideMarker: '🦋 extra text ignored'
    })
    expect(updated.ok).toBe(true)

    const secondStore = new SettingsStore(filePath)
    const reloaded = secondStore.load()
    expect(reloaded.recovered).toBe(false)
    expect(reloaded.settings.workIntervalMinutes).toBe(30)
    expect(reloaded.settings.strictMode).toBe(true)
    expect(reloaded.settings.randomizeExercises).toBe(true)
    expect(reloaded.settings.theme).toBe('lavender')
    expect(reloaded.settings.animationSpeed).toBe(1.5)
    expect(reloaded.settings.guideMarker).toBe('🦋')
  })

  it('migrates v1.0.0 settings cleanly to schemaVersion 2 without marking corrupt', () => {
    const { filePath, store } = makeTempStore()
    const legacyV1 = {
      schemaVersion: 1,
      workIntervalMinutes: 25,
      preBreakWarningSeconds: 10,
      introMessageSeconds: 3,
      lookAwayEnabled: true,
      lookAwaySeconds: 20,
      exerciseEnabled: true,
      exerciseSeconds: 28,
      enabledExercises: ['circle', 'figure8', 'spiral'],
      lastExerciseIndex: 1,
      lastQuoteIndex: 2,
      strictMode: false,
      snoozeMinutes: 5,
      autoPauseOnIdle: true,
      idleThresholdMinutes: 5,
      deferOnFullscreenApp: true,
      soundEnabled: true,
      soundVolume: 0.7,
      launchAtStartup: true,
      theme: 'dark'
    }
    writeFileSync(filePath, JSON.stringify(legacyV1), 'utf-8')

    const loaded = store.load()
    expect(loaded.recovered).toBe(false)
    expect(loaded.settings.schemaVersion).toBe(2)
    expect(loaded.settings.workIntervalMinutes).toBe(25)
    expect(loaded.settings.theme).toBe('pine')
    expect(loaded.settings.animationSpeed).toBe(1.5)
    expect(loaded.settings.guideMarker).toBe('dot')
    expect(loaded.settings.enabledExercises).toEqual(['circle', 'figure8', 'spiral'])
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
