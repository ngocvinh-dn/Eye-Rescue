import { existsSync, mkdirSync, renameSync, writeFileSync, readFileSync, unlinkSync } from 'fs'
import { dirname, join } from 'path'
import { DEFAULT_SETTINGS } from '@shared/constants'
import { appSettingsSchema, validateMergedSettings } from '@shared/schema'
import type { AppSettings, IpcResult } from '@shared/types'

export interface LoadSettingsResult {
  settings: AppSettings
  recovered: boolean
  corruptBackupPath?: string
}

export class SettingsStore {
  private readonly filePath: string
  private current: AppSettings = { ...DEFAULT_SETTINGS }

  constructor(filePath: string) {
    this.filePath = filePath
  }

  public get(): AppSettings {
    return {
      ...this.current,
      enabledExercises: [...this.current.enabledExercises]
    }
  }

  public load(): LoadSettingsResult {
    mkdirSync(dirname(this.filePath), { recursive: true })

    if (!existsSync(this.filePath)) {
      this.current = { ...DEFAULT_SETTINGS, enabledExercises: [...DEFAULT_SETTINGS.enabledExercises] }
      this.writeAtomic(this.current)
      return { settings: this.get(), recovered: false }
    }

    try {
      const rawText = readFileSync(this.filePath, 'utf-8')
      const parsedJson: unknown = JSON.parse(rawText)
      const parsed = appSettingsSchema.safeParse(parsedJson)
      if (parsed.success) {
        this.current = parsed.data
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
    const defaults: AppSettings = {
      ...DEFAULT_SETTINGS,
      enabledExercises: [...DEFAULT_SETTINGS.enabledExercises]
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

    this.current = { ...DEFAULT_SETTINGS, enabledExercises: [...DEFAULT_SETTINGS.enabledExercises] }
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
      // Fallback for Windows locks where rename over existing fails.
      if (existsSync(this.filePath)) {
        unlinkSync(this.filePath)
      }
      renameSync(tmpPath, this.filePath)
    }
  }
}
