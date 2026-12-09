// node scripts/icons.ts — draws the app icon (a sheet of grid paper with a dog-eared corner, a highlighted
// prompt and a sticky note) into public/icons/. Output is committed; rerun only when the design changes.
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

type RGBA = [number, number, number, number]
const hex = (h: string, a = 1): RGBA => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a]

const C = {
  desk: hex('#d9d4c7'),
  paper: hex('#fdfdfb'),
  grid: hex('#c9d8e6'),
  fold: hex('#e6eaee'),
  ink: hex('#26292d'),
  highlight: hex('#ff78aa', 0.45),
  sticky: hex('#fff59b'),
}

/** Page geometry in page-local units (0..1). */
const FOLD = 0.26
const GRID = 1 / 8

function pageColor(u: number, v: number): RGBA | null {
  if (u < 0 || u > 1 || v < 0 || v > 1) return null
  if (u - v > 1 - FOLD) return null // the corner folded away
  if (u >= 1 - FOLD && v <= FOLD) return C.fold // the folded flap
  let c: RGBA = C.paper
  const gu = (u / GRID) % 1
  const gv = (v / GRID) % 1
  if (gu < 0.07 || gv < 0.07) c = C.grid
  if (u > 0.16 && u < 0.62 && v > 0.27 && v < 0.31) c = C.ink
  if (u > 0.16 && u < 0.5 && v > 0.36 && v < 0.4) c = C.ink
  if (u > 0.14 && u < 0.74 && v > 0.33 && v < 0.43) c = over(c, C.highlight)
  if (u > 0.22 && u < 0.84 && v > 0.58 && v < 0.84) c = C.sticky
  return c
}

function over(base: RGBA, top: RGBA): RGBA {
  const a = top[3]
  return [base[0] * (1 - a) + top[0] * a, base[1] * (1 - a) + top[1] * a, base[2] * (1 - a) + top[2] * a, 1]
}

/** inset: page margin as a share of the icon; radius: corner rounding of the whole icon. */
function render(size: number, { inset, radius }: { inset: number; radius: number }) {
  const SS = 4
  const rows: Buffer[] = []
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4)
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0, 0]
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const px = (x + (sx + 0.5) / SS) / size
          const py = (y + (sy + 0.5) / SS) / size
          if (!inRounded(px, py, radius)) continue
          const c = pageColor((px - inset) / (1 - 2 * inset), (py - inset) / (1 - 2 * inset)) ?? C.desk
          acc[0] += c[0]
          acc[1] += c[1]
          acc[2] += c[2]
          acc[3] += 255
        }
      const n = SS * SS
      const a = acc[3] / n
      const o = 1 + x * 4
      row[o] = a ? Math.round(acc[0] / (acc[3] / 255)) : 0
      row[o + 1] = a ? Math.round(acc[1] / (acc[3] / 255)) : 0
      row[o + 2] = a ? Math.round(acc[2] / (acc[3] / 255)) : 0
      row[o + 3] = Math.round(a)
    }
    rows.push(row)
  }
  return png(size, Buffer.concat(rows))
}

function inRounded(x: number, y: number, r: number) {
  if (r <= 0) return true
  const cx = Math.min(Math.max(x, r), 1 - r)
  const cy = Math.min(Math.max(y, r), 1 - r)
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
}

function png(size: number, raw: Buffer) {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

const dir = new URL('../public/icons/', import.meta.url)
const regular = { inset: 0.12, radius: 0.2 }
writeFileSync(new URL('icon-192.png', dir), render(192, regular))
writeFileSync(new URL('icon-512.png', dir), render(512, regular))
writeFileSync(new URL('maskable-512.png', dir), render(512, { inset: 0.2, radius: 0 }))
writeFileSync(new URL('apple-touch-icon.png', dir), render(180, { inset: 0.14, radius: 0 }))

const grid = Array.from({ length: 9 }, (_, i) => 12 + i * 9.5)
writeFileSync(
  new URL('icon.svg', dir),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect width="100" height="100" rx="20" fill="#d9d4c7"/>
<clipPath id="p"><path d="M12 12H68.24L88 31.76V88H12Z"/></clipPath>
<g clip-path="url(#p)"><rect x="12" y="12" width="76" height="76" fill="#fdfdfb"/>
${grid.map((g) => `<path d="M${g} 12V88M12 ${g}H88" stroke="#c9d8e6" stroke-width=".7"/>`).join('')}
<rect x="24" y="32.5" width="35" height="3" fill="#26292d"/><rect x="24" y="39.4" width="26" height="3" fill="#26292d"/>
<rect x="22.6" y="37.1" width="45.6" height="7.6" fill="#ff78aa" fill-opacity=".45"/>
<rect x="28.7" y="56" width="47.1" height="19.8" fill="#fff59b"/></g>
<path d="M68.24 12V31.76H88Z" fill="#e6eaee"/>
</svg>
`,
)
console.log('icons written')
