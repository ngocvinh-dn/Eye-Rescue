import { existsSync, mkdirSync, renameSync, writeFileSync, readFileSync, unlinkSync } from 'fs'
import { dirname, join } from 'path'
import { DEFAULT_SETTINGS } from '@shared/constants'
import { appSettingsSchema, migrateRawSettings, validateMergedSettings } from '@shared/schema'
import type { AppSettings, IpcResult } from '@shared/types'

export interface LoadSettingsResult {
  settings: AppSettings
  recovered: boolean
  corruptBackupPath?: string
}

function cloneSettings(src: AppSettings): AppSettings {
  return {
    ...src,
    enabledExercises: [...src.enabledExercises],
    customSounds: src.customSounds.map((s) => ({ ...s })),
    selectedSoundIds: [...src.selectedSoundIds]
  }
}

export class SettingsStore {
  private readonly filePath: string
  private current: AppSettings = cloneSettings(DEFAULT_SETTINGS)

  constructor(filePath: string) {
    this.filePath = filePath
  }

  public get(): AppSettings {
    return cloneSettings(this.current)
  }

  public load(): LoadSettingsResult {
    mkdirSync(dirname(this.filePath), { recursive: true })

    if (!existsSync(this.filePath)) {
      this.current = cloneSettings(DEFAULT_SETTINGS)
      this.writeAtomic(this.current)
      return { settings: this.get(), recovered: false }
    }

    try {
      const rawText = readFileSync(this.filePath, 'utf-8')
      const parsedJson: unknown = JSON.parse(rawText)
      const needsRewrite =
        typeof parsedJson === 'object' &&
        parsedJson !== null &&
        ((parsedJson as Record<string, unknown>).schemaVersion === 1 ||
          (parsedJson as Record<string, unknown>).randomizeExercises === undefined)

      const migrated = migrateRawSettings(parsedJson)
      const parsed = appSettingsSchema.safeParse(migrated)
      if (parsed.success) {
        this.current = parsed.data
        if (needsRewrite) {
          this.writeAtomic(this.current)
        }
        return { settings: this.get(), recovered: false }
      }
      return this.recoverCorruptFile()
    } catch {
      return this.recoverCorruptFile()
    }
  }

  public update(rawPatch: unknown): IpcResult<AppSettings> {
    const validated = validateMergedSettings(this.current, rawPatch)
    if (!validated.ok) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: validated.message,
          field: validated.field
        }
      }
    }

    try {
      this.writeAtomic(validated.data)
      this.current = validated.data
      return { ok: true, data: this.get() }
    } catch {
      return {
        ok: false,
        error: {
          code: 'STORAGE_ERROR',
          message: 'Không thể lưu file cài đặt'
        }
      }
    }
  }

  public reset(): IpcResult<AppSettings> {
    // Keep uploaded sound library metadata intact on reset; only reset preferences.
    const defaults: AppSettings = {
      ...cloneSettings(DEFAULT_SETTINGS),
      customSounds: this.current.customSounds.map((s) => ({ ...s }))
    }
    try {
      this.writeAtomic(defaults)
      this.current = defaults
      return { ok: true, data: this.get() }
    } catch {
      return {
        ok: false,
        error: {
          code: 'STORAGE_ERROR',
          message: 'Không thể khôi phục cài đặt mặc định'
        }
      }
    }
  }

  private recoverCorruptFile(): LoadSettingsResult {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const backupPath = join(dirname(this.filePath), `settings.corrupt-${timestamp}.json`)
    let corruptBackupPath: string | undefined

    try {
      if (existsSync(this.filePath)) {
        renameSync(this.filePath, backupPath)
        corruptBackupPath = backupPath
      }
    } catch {
      // Best-effort backup; continue recovering with defaults.
    }

    this.current = cloneSettings(DEFAULT_SETTINGS)
    this.writeAtomic(this.current)
    return {
      settings: this.get(),
      recovered: true,
      corruptBackupPath
    }
  }

  private writeAtomic(settings: AppSettings): void {
    mkdirSync(dirname(this.filePath), { recursive: true })
    const tmpPath = `${this.filePath}.tmp`
    writeFileSync(tmpPath, `${JSON.stringify(settings, null, 2)}\n`, 'utf-8')
    try {
      renameSync(tmpPath, this.filePath)
    } catch {
      if (existsSync(this.filePath)) {
        unlinkSync(this.filePath)
      }
      renameSync(tmpPath, this.filePath)
    }
  }
}
