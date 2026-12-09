// Turns the official prompt library pages (zh + en HTML) into the notes snapshot. Pure: no I/O.
// See docs/adr/0001-snapshot-notes-from-docs-html.md.
import { LANGS, type Labels, type Lang, type Note, type NoteText, type PromptSegment, type Snapshot, type WhySegment } from '../../src/data/snapshot.ts'
import { readLiteral, type Literal } from './literal.ts'

export class SyncError extends Error {
  override name = 'SyncError'
}

export const EXPECTED_NOTE_COUNT = 52

type Obj = { [key: string]: Literal }

type Page = {
  raw: Obj[]
  labels: Labels
  text: Obj
}

export function parseSnapshot(pages: Record<Lang, string>, { expectedCount = EXPECTED_NOTE_COUNT } = {}): Snapshot {
  const parsed = { zh: readPage(pages.zh, 'zh'), en: readPage(pages.en, 'en') }

  const ids = parsed.en.raw.map((r) => str(r, 'id', 'en note'))
  const zhIds = parsed.zh.raw.map((r) => str(r, 'id', 'zh note'))
  if (!sameSet(ids, zhIds)) {
    throw new SyncError(`zh and en note ids differ: ${symmetricDiff(ids, zhIds).join(', ')}`)
  }
  if (new Set(ids).size !== ids.length) throw new SyncError('duplicate note ids')
  if (ids.length !== expectedCount) throw new SyncError(`expected ${expectedCount} notes, found ${ids.length}`)

  const notes: Note[] = parsed.en.raw.map((raw) => {
    const id = str(raw, 'id', 'note')
    const where = `note ${id}`
    const phase = str(raw, 'sdlc', where)
    const category = str(raw, 'cat', where)
    const starter = raw.startN ?? null
    if (starter !== null && typeof starter !== 'number') throw new SyncError(`${where}: startN is not a number`)

    const text = {} as Record<Lang, NoteText>
    for (const lang of LANGS) {
      const page = parsed[lang]
      const langRaw = page.raw.find((r) => r.id === id)!
      const entry = page.text[id]
      if (!isObj(entry)) throw new SyncError(`${where}: missing ${lang} text`)
      if (!(phase in page.labels.phase)) throw new SyncError(`${where}: missing ${lang} label for phase ${phase}`)
      if (!(category in page.labels.category)) throw new SyncError(`${where}: missing ${lang} label for category ${category}`)
      const template = typeof entry.prompt === 'string' ? entry.prompt : str(langRaw, 'prompt', `${where} (${lang})`)
      const slots = entry.prompt !== undefined ? entry.slots : langRaw.slots
      text[lang] = {
        title: str(entry, 'title', `${where} (${lang})`),
        prompt: splitPrompt(template, isObj(slots) ? slots : {}, `${where} (${lang})`),
        why: splitWhy(str(entry, 'teaches', `${where} (${lang})`)),
      }
    }
    return { id, phase, category, starter, text }
  })

  return { labels: { zh: parsed.zh.labels, en: parsed.en.labels }, notes }
}

/** Prompt template `fix {path}` + slots `{path: 'a.ts'}` → text and slot segments, slots filled with the official example. */
export function splitPrompt(template: string, slots: Obj, where = 'prompt'): PromptSegment[] {
  const out: PromptSegment[] = []
  template.split(/\{(\w+)\}/).forEach((part, i) => {
    if (i % 2 === 0) {
      if (part) out.push({ kind: 'text', text: part })
      return
    }
    const example = slots[part]
    if (typeof example !== 'string') throw new SyncError(`${where}: missing example for slot {${part}}`)
    out.push({ kind: 'slot', text: example })
  })
  return out
}

const KEY_CHORD = String.raw`\b(?:Shift|Ctrl|Control|Cmd|Command|Alt|Option|Meta)(?:\+[A-Za-z0-9]+)+`
const WHY_TOKEN = new RegExp(String.raw`\[([^\]]+)\]\([^)]*\)|` + '`([^`]+)`|' + `(${KEY_CHORD})`, 'g')

/**
 * Why text → text and code segments. Markdown links keep only their text; inline code, command links
 * (`[/batch](…)`) and key chords (Shift+Tab) become code.
 */
export function splitWhy(text: string): WhySegment[] {
  const out: WhySegment[] = []
  const push = (kind: WhySegment['kind'], t: string) => {
    if (!t) return
    const last = out.at(-1)
    if (last?.kind === kind && kind === 'text') last.text += t
    else out.push({ kind, text: t })
  }
  let at = 0
  for (const m of text.matchAll(WHY_TOKEN)) {
    push('text', text.slice(at, m.index))
    const [, link, code, chord] = m
    if (link !== undefined) {
      const inner = /^`(.*)`$/.exec(link)
      if (inner) push('code', inner[1])
      else push(link.startsWith('/') ? 'code' : 'text', link)
    } else push('code', code ?? chord)
    at = m.index + m[0].length
  }
  push('text', text.slice(at))
  return out
}

function readPage(html: string, lang: Lang): Page {
  const src = componentSource(html)
  if (src === null) throw new SyncError(`${lang} page: embedded PromptLibrary data not found`)
  const grab = (marker: string) => {
    const at = src.indexOf(marker)
    if (at < 0) throw new SyncError(`${lang} page: ${marker} not found`)
    try {
      return readLiteral(src, at + marker.length)
    } catch (e) {
      throw new SyncError(`${lang} page: cannot read ${marker} (${(e as Error).message})`)
    }
  }
  const raw = grab('const RAW=useMemo(()=>')
  const phase = grab('const phaseLabels=')
  const category = grab('const catLabels=')
  const text = grab('const text=')
  if (!Array.isArray(raw) || !raw.every(isObj)) throw new SyncError(`${lang} page: RAW is not a list of notes`)
  if (!isStrRecord(phase) || !isStrRecord(category) || !isObj(text)) throw new SyncError(`${lang} page: labels or text malformed`)
  return { raw, labels: { phase, category }, text }
}

/** The compiled MDX source that defines PromptLibrary, stored in the page as a JSON string. */
function componentSource(html: string): string | null {
  const key = '"compiledSource":"'
  for (let at = html.indexOf(key); at >= 0; at = html.indexOf(key, at + 1)) {
    let end = at + key.length
    while (end < html.length && html[end] !== '"') end += html[end] === '\\' ? 2 : 1
    const body = html.slice(at + key.length, end)
    if (!body.includes('const PromptLibrary=')) continue
    return JSON.parse(`"${body}"`) as string
  }
  return null
}

function isObj(v: Literal | undefined): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isStrRecord(v: Literal): v is Record<string, string> {
  return isObj(v) && Object.values(v).every((x) => typeof x === 'string')
}

function str(obj: Obj, key: string, where: string): string {
  const v = obj[key]
  if (typeof v !== 'string' || !v) throw new SyncError(`${where}: missing ${key}`)
  return v
}

function sameSet(a: string[], b: string[]) {
  const sb = new Set(b)
  return a.length === b.length && a.every((x) => sb.has(x))
}

function symmetricDiff(a: string[], b: string[]) {
  const sa = new Set(a)
  const sb = new Set(b)
  return [...a.filter((x) => !sb.has(x)), ...b.filter((x) => !sa.has(x))]
}
