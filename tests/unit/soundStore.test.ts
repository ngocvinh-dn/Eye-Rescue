import { existsSync, mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { SoundStore } from '@main/soundStore'

function makeDummyWavBase64(): string {
  const buf = Buffer.alloc(64)
  buf.write('RIFF', 0, 'ascii')
  buf.writeUInt32LE(56, 4)
  buf.write('WAVE', 8, 'ascii')
  buf.write('fmt ', 12, 'ascii')
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(22050, 24)
  buf.writeUInt32LE(44100, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36, 'ascii')
  buf.writeUInt32LE(20, 40)
  return buf.toString('base64')
}

describe('SoundStore', () => {
  const tempDirs: string[] = []

  function makeTempStore(): { dir: string; store: SoundStore } {
    const dir = mkdtempSync(join(tmpdir(), 'eye-rescue-sounds-'))
    tempDirs.push(dir)
    return { dir, store: new SoundStore(dir) }
  }

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('saves valid trimmed WAV, reads data URL, and deletes cleanly', () => {
    const { store } = makeTempStore()
    const saved = store.saveTrimmedWav({
      name: 'Nhạc chill',
      durationSeconds: 15.5,
      wavBase64: makeDummyWavBase64()
    })

    expect(saved.ok).toBe(true)
    if (!saved.ok) return

    const dataUrl = store.readSoundDataUrl(saved.data.fileName)
    expect(dataUrl.ok).toBe(true)
    if (dataUrl.ok) {
      expect(dataUrl.data.startsWith('data:audio/wav;base64,')).toBe(true)
    }

    store.deleteSoundFile(saved.data.fileName)
    const afterDelete = store.readSoundDataUrl(saved.data.fileName)
    expect(afterDelete.ok).toBe(false)
  })

  it('rejects non-WAV binary payloads and path traversal filenames', () => {
    const { store } = makeTempStore()
    const bad = store.saveTrimmedWav({
      name: 'Fake',
      durationSeconds: 5,
      wavBase64: Buffer.from('not a real wav file at all'.repeat(4)).toString('base64')
    })
    expect(bad.ok).toBe(false)

    const traversal = store.readSoundDataUrl('../settings.json')
    expect(traversal.ok).toBe(false)
  })

  it('removes entire sounds folder cleanly during uninstall', () => {
    const { dir, store } = makeTempStore()
    store.saveTrimmedWav({
      name: 'Test',
      durationSeconds: 3,
      wavBase64: makeDummyWavBase64()
    })
    expect(existsSync(join(dir, 'sounds'))).toBe(true)

    store.removeAllSounds()
    expect(existsSync(join(dir, 'sounds'))).toBe(false)
  })
})
