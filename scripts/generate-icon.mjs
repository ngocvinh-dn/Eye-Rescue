import { mkdirSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { deflateSync } from 'zlib'

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function renderEyePng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  const cx = (size - 1) / 2
  const cy = (size - 1) / 2
  const rx = size * 0.45
  const ry = size * 0.30
  const irisOuter = size * 0.22
  const irisInner = size * 0.16
  const pupilR = size * 0.095

  for (let y = 0; y < size; y++) {
    const rowOffset = y * (size * 4 + 1)
    raw[rowOffset] = 0
    for (let x = 0; x < size; x++) {
      const dx = x - cx
      const dy = y - cy
      const eyeNorm = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry)
      const dist = Math.hypot(dx, dy)
      const catch1 = Math.hypot(dx + size * 0.06, dy + size * 0.06)
      const catch2 = Math.hypot(dx - size * 0.055, dy - size * 0.055)

      let r = 0
      let g = 0
      let b = 0
      let a = 0

      if (eyeNorm <= 1.14 && eyeNorm >= 0.86) {
        // Pine dark outline
        r = 13
        g = 21
        b = 20
        a = 255
      } else if (eyeNorm < 0.86) {
        if (catch1 <= size * 0.042 || catch2 <= size * 0.022) {
          r = 245
          g = 248
          b = 244
          a = 255
        } else if (dist <= pupilR) {
          r = 13
          g = 21
          b = 20
          a = 255
        } else if (dist <= irisInner) {
          r = 81
          g = 158
          b = 138
          a = 255
        } else if (dist <= irisOuter) {
          r = 42
          g = 123
          b = 104
          a = 255
        } else {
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
  ihdr[8] = 8
  ihdr[9] = 6
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

function buildIco(sizes) {
  const pngs = sizes.map((s) => ({ size: s, data: renderEyePng(s) }))
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // type = ICO
  header.writeUInt16LE(pngs.length, 4)

  const entries = []
  let offset = 6 + pngs.length * 16
  for (const img of pngs) {
    const entry = Buffer.alloc(16)
    entry[0] = img.size >= 256 ? 0 : img.size
    entry[1] = img.size >= 256 ? 0 : img.size
    entry[2] = 0
    entry[3] = 0
    entry.writeUInt16LE(1, 4) // color planes
    entry.writeUInt16LE(32, 6) // bits per pixel
    entry.writeUInt32LE(img.data.length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += img.data.length
  }

  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)])
}

const outDir = resolve(process.cwd(), 'build')
mkdirSync(outDir, { recursive: true })
const icoBuffer = buildIco([16, 32, 48, 64, 256])
writeFileSync(resolve(outDir, 'icon.ico'), icoBuffer)
console.log(`Generated build/icon.ico (${icoBuffer.length} bytes)`)
