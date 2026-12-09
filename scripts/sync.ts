// pnpm sync — re-snapshot the official prompt library into src/data/notes.json.
// Writes nothing unless both pages parse cleanly.
import { renameSync, rmSync, writeFileSync } from 'node:fs'
import { parseSnapshot } from './sync/parse.ts'

const SOURCES = {
  zh: 'https://code.claude.com/docs/zh-CN/prompt-library',
  en: 'https://code.claude.com/docs/en/prompt-library',
} as const
const OUT = new URL('../src/data/notes.json', import.meta.url)

async function fetchPage(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`)
  return res.text()
}

try {
  const [zh, en] = await Promise.all([fetchPage(SOURCES.zh), fetchPage(SOURCES.en)])
  const snapshot = parseSnapshot({ zh, en })
  const tmp = new URL('notes.json.tmp', OUT)
  try {
    writeFileSync(tmp, JSON.stringify(snapshot, null, 2) + '\n')
    renameSync(tmp, OUT)
  } finally {
    rmSync(tmp, { force: true })
  }
  console.log(`synced ${snapshot.notes.length} notes → src/data/notes.json`)
} catch (e) {
  console.error(`sync failed: ${(e as Error).message}`)
  process.exit(1)
}
