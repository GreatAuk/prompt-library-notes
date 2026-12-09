import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Snapshot } from '../src/data/snapshot.ts'

const root = new URL('../', import.meta.url)
const generated = new URL('src/fonts/generated/', root)

const ranges = (weight: number) =>
  [...readFileSync(new URL('fonts.css', generated), 'utf8').matchAll(/font-weight:(\d+);.*?unicode-range:([^}]+)\}/g)]
    .filter((m) => Number(m[1]) === weight)
    .flatMap((m) => m[2].split(',').map((p) => p.trim().replace(/^U\+/i, '').split('-').map((h) => parseInt(h, 16))))

const covered = (weight: number, ch: string) => {
  const cp = ch.codePointAt(0)!
  return ranges(weight).some(([lo, hi = lo]) => cp >= lo && cp <= hi)
}

describe('font subset', () => {
  beforeAll(() => {
    execFileSync('node', ['scripts/fonts.ts'], { cwd: root, stdio: 'ignore' })
  })

  it('covers every character shown in notes and UI strings', () => {
    const snapshot = JSON.parse(readFileSync(new URL('src/data/notes.json', root), 'utf8')) as Snapshot
    const ui = readFileSync(new URL('src/ui/strings.ts', root), 'utf8')
    const shown = JSON.stringify(snapshot.notes) + ui
    const missing = [...new Set(shown)].filter((ch) => ch.trim() && /[^\x00-\x7f]/.test(ch) && !covered(400, ch))
    // JSON escapes aside, any non-ASCII char in the text must be in the regular subset
    expect(missing.join('')).toBe('')
  })

  it('stays within a few hundred KB', () => {
    const total = readdirSync(generated)
      .filter((f) => f.endsWith('.woff2'))
      .reduce((sum, f) => sum + statSync(new URL(f, generated)).size, 0)
    expect(total).toBeGreaterThan(0)
    expect(total).toBeLessThan(600 * 1024)
  })

  it('ships the OFL license', () => {
    expect(existsSync(new URL('public/licenses/LXGWWenKai-OFL.txt', root))).toBe(true)
  })
})
