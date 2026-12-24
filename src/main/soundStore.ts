import { randomUUID } from 'crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'fs'
import { basename, extname, join } from 'path'
import { dialog, type BrowserWindow } from 'electron'
import { MAX_SAVED_WAV_BYTES, MAX_UPLOAD_AUDIO_BYTES } from '@shared/constants'
import type { CustomSoundEntry, IpcResult, PickedAudioFile, SaveTrimmedSoundInput } from '@shared/types'

const SAFE_WAV_NAME_RE = /^[a-zA-Z0-9_-]+\.wav$/

function mimeFromExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case '.mp3':
      return 'audio/mpeg'
    case '.wav':
      return 'audio/wav'
    case '.ogg':
      return 'audio/ogg'
    case '.m4a':
      return 'audio/mp4'
    case '.flac':
      return 'audio/flac'
    default:
      return 'application/octet-stream'
  }
}

function isValidWavHeader(buf: Buffer): boolean {
  if (buf.length < 44) return false
  return buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
}

export class SoundStore {
  private readonly soundsDir: string

  constructor(userDataDir: string) {
    this.soundsDir = join(userDataDir, 'sounds')
  }

  public async pickAudioFile(parentWindow: BrowserWindow | null): Promise<IpcResult<PickedAudioFile | null>> {
    try {
      const options: Electron.OpenDialogOptions = {
        title: 'Chọn file nhạc báo nghỉ',
        properties: ['openFile'],
        filters: [
          {
            name: 'Tệp âm thanh',
            extensions: ['mp3', 'wav', 'ogg', 'm4a', 'flac']
          }
        ]
      }
      const res = parentWindow
        ? await dialog.showOpenDialog(parentWindow, options)
        : await dialog.showOpenDialog(options)

      if (res.canceled || res.filePaths.length === 0) {
        return { ok: true, data: null }
      }

      const filePath = res.filePaths[0]
      const stats = statSync(filePath)
      if (stats.size <= 0 || stats.size > MAX_UPLOAD_AUDIO_BYTES) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'File nhạc phải nhỏ hơn 25 MB'
          }
        }
      }

      const ext = extname(filePath)
      const base = basename(filePath, ext).slice(0, 60) || 'Nhạc báo nghỉ'
      const raw = readFileSync(filePath)

      return {
        ok: true,
        data: {
          name: base,
          mimeType: mimeFromExt(ext),
          base64Data: raw.toString('base64')
        }
      }
    } catch {
      return {
        ok: false,
        error: {
          code: 'STORAGE_ERROR',
          message: 'Không thể đọc file nhạc đã chọn'
        }
      }
    }
  }

  public saveTrimmedWav(input: SaveTrimmedSoundInput): IpcResult<CustomSoundEntry> {
    try {
      const wavBuffer = Buffer.from(input.wavBase64, 'base64')
      if (wavBuffer.length > MAX_SAVED_WAV_BYTES) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Đoạn nhạc sau khi cắt vượt quá dung lượng cho phép'
          }
        }
      }
      if (!isValidWavHeader(wavBuffer)) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Định dạng âm thanh sau khi cắt không hợp lệ'
          }
        }
      }

      mkdirSync(this.soundsDir, { recursive: true })
      const id = randomUUID().replace(/-/g, '').slice(0, 16)
      const fileName = `sound_${id}.wav`
      const destPath = join(this.soundsDir, fileName)
      const tmpPath = `${destPath}.tmp`

      writeFileSync(tmpPath, wavBuffer)
      try {
        renameSync(tmpPath, destPath)
      } catch {
        if (existsSync(destPath)) unlinkSync(destPath)
        renameSync(tmpPath, destPath)
      }

      return {
        ok: true,
        data: {
          id,
          name: input.name.trim(),
          fileName,
          durationSeconds: Math.round(input.durationSeconds * 10) / 10,
          createdAt: new Date().toISOString()
        }
      }
    } catch {
      return {
        ok: false,
        error: {
          code: 'STORAGE_ERROR',
          message: 'Không thể lưu đoạn nhạc đã cắt'
        }
      }
    }
  }

  public readSoundDataUrl(fileName: string): IpcResult<string> {
    if (!SAFE_WAV_NAME_RE.test(fileName)) {
      return {
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'Tên file âm thanh không hợp lệ' }
      }
    }
    const targetPath = join(this.soundsDir, fileName)
    if (!existsSync(targetPath)) {
      return {
        ok: false,
        error: { code: 'STORAGE_ERROR', message: 'Không tìm thấy file nhạc đã lưu' }
      }
    }
    try {
      const data = readFileSync(targetPath)
      return {
        ok: true,
        data: `data:audio/wav;base64,${data.toString('base64')}`
      }
    } catch {
      return {
        ok: false,
        error: { code: 'STORAGE_ERROR', message: 'Không thể đọc file nhạc đã lưu' }
      }
    }
  }

  public deleteSoundFile(fileName: string): void {
    if (!SAFE_WAV_NAME_RE.test(fileName)) return
    const targetPath = join(this.soundsDir, fileName)
    try {
      if (existsSync(targetPath)) {
        rmSync(targetPath, { force: true })
      }
    } catch {
      // Best-effort file cleanup.
    }
  }

  public removeAllSounds(): void {
    try {
      if (existsSync(this.soundsDir)) {
        rmSync(this.soundsDir, { recursive: true, force: true })
      }
    } catch {
      // Best-effort cleanup during uninstall.
    }
  }
}
