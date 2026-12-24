import { deflateSync } from 'zlib'
import { nativeImage, type NativeImage } from 'electron'

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

/**
 * Generates a crisp 32x32 Sage-Teal Eye Rescue RGBA PNG buffer offline with zero external assets.
 */
function buildEyeIconPng(size = 32): Buffer {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  const cx = (size - 1) / 2
  const cy = (size - 1) / 2
  const rx = size * 0.45
  const ry = size * 0.30
  const irisR = size * 0.21
  const pupilR = size * 0.10

  for (let y = 0; y < size; y++) {
    const rowOffset = y * (size * 4 + 1)
    raw[rowOffset] = 0 // filter type 0
    for (let x = 0; x < size; x++) {
      const dx = x - cx
      const dy = y - cy
      const eyeNorm = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry)
      const dist = Math.hypot(dx, dy)
      const catchDist = Math.hypot(dx + size * 0.06, dy + size * 0.06)

      let r = 0
      let g = 0
      let b = 0
      let a = 0

      if (eyeNorm <= 1.15 && eyeNorm >= 0.85) {
        // Dark pine outline
        r = 13
        g = 21
        b = 20
        a = 255
      } else if (eyeNorm < 0.85) {
        if (catchDist <= size * 0.045) {
          // Catchlight sparkle
          r = 245
          g = 248
          b = 244
          a = 255
        } else if (dist <= pupilR) {
          // Deep pupil
          r = 13
          g = 21
          b = 20
          a = 255
        } else if (dist <= irisR) {
          // Sage teal iris
          r = 42
          g = 123
          b = 104
          a = 255
        } else {
          // Warm eye-friendly sclera
          r = 238
          g = 244
          b = 240
          a = 255
        }
      }

      const px = rowOffset + 1 + x * 4
      raw[px] = r
      raw[px + 1] = g
      raw[px + 2] = b
      raw[px + 3] = a
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

export function createTrayNativeImage(): NativeImage {
  return nativeImage.createFromBuffer(buildEyeIconPng(32))
}
