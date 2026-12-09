import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseSnapshot, splitPrompt, splitWhy } from './parse.ts'

const fixture = (lang: 'zh' | 'en') => readFileSync(new URL(`../../test/fixtures/${lang}.html`, import.meta.url), 'utf8')
const pages = { zh: fixture('zh'), en: fixture('en') }

describe('parseSnapshot', () => {
  it('parses all 52 notes, 5 of them starters numbered 1–5', () => {
    const snap = parseSnapshot(pages)
    expect(snap.notes).toHaveLength(52)
    expect(snap.notes.filter((n) => n.starter !== null).map((n) => n.starter).sort()).toEqual([1, 2, 3, 4, 5])
  })
  it('keeps only the fields the app uses, in both languages, keyed by the official id', () => {
    const snap = parseSnapshot(pages)
    const note = snap.notes.find((n) => n.id === 'explain-unfamiliar-code')!
    expect(Object.keys(note).sort()).toEqual(['category', 'id', 'phase', 'starter', 'text'])
    expect(Object.keys(note.text.zh).sort()).toEqual(['prompt', 'title', 'why'])
    expect(note).toMatchObject({ phase: 'discover', category: 'Understand', starter: null })
    expect(note.text.en.title).toBe('Explain unfamiliar code')
    expect(snap.notes[0]).toMatchObject({ id: 'get-oriented-in-a', starter: 1 })
    expect(snap.notes[0].text.zh.title).toBe('快速熟悉新仓库')
    expect(snap.labels.zh.phase.build).toBe('构建')
    expect(snap.labels.en.category.Test).toBe('Test')
  })

  it('splits prompts into text and slots filled with the official example', () => {
    const snap = parseSnapshot(pages)
    const note = snap.notes.find((n) => n.id === 'explain-unfamiliar-code')!
    expect(note.text.en.prompt).toEqual([
      { kind: 'text', text: 'explain what ' },
      { kind: 'slot', text: 'src/scheduler/queue.ts' },
      { kind: 'text', text: ' does and how data flows through it. write it up as ' },
      { kind: 'slot', text: 'an HTML page with a diagram, then open it in my browser' },
    ])
    expect(note.text.zh.prompt.some((s) => s.kind === 'slot')).toBe(true)
  })

  it('turns links in the why into plain text and commands into code', () => {
    const why = (id: string) => parseSnapshot(pages).notes.find((n) => n.id === id)!.text
    const all = parseSnapshot(pages).notes.flatMap((n) => [...n.text.en.why, ...n.text.zh.why])
    expect(all.some((s) => /\]\(|\(\//.test(s.text))).toBe(false)
    const batch = all.filter((s) => s.kind === 'code').map((s) => s.text)
    expect(batch).toContain('/batch')
    expect(batch).toContain('Shift+Tab')
    expect(why('get-oriented-in-a').en.why).toEqual([
      { kind: 'text', text: 'Describe what you want to know, not which files to read. Claude explores the project on its own and returns a summary of how it fits together.' },
    ])
  })

  it('reads inline code from why text written as a backtick or a double-quoted literal', () => {
    const tamper = (html: string, literal: string) =>
      html.replace(/(\\"get-oriented-in-a\\":\{title:`[^`]*`,teaches:)`[^`]*`/, (_, head) => head + literal)
    const backtick = { zh: pages.zh, en: tamper(pages.en, '`run \\\\`/init\\\\` first`') }
    const quoted = { zh: pages.zh, en: tamper(pages.en, '\\"run `/init` first\\"') }
    const expected = [
      { kind: 'text', text: 'run ' },
      { kind: 'code', text: '/init' },
      { kind: 'text', text: ' first' },
    ]
    expect(parseSnapshot(backtick).notes[0].text.en.why).toEqual(expected)
    expect(parseSnapshot(quoted).notes[0].text.en.why).toEqual(expected)
  })

  describe('fails loudly instead of producing partial data', () => {
    it('when the embedded data is missing', () => {
      expect(() => parseSnapshot({ zh: pages.zh, en: '<html></html>' })).toThrow(/en page.*not found/)
    })

    it('when zh and en ids differ', () => {
      const zh = pages.zh.replaceAll('get-oriented-in-a', 'renamed-in-zh')
      expect(() => parseSnapshot({ zh, en: pages.en })).toThrow(/ids differ.*get-oriented-in-a/)
    })

    it('when the note count is unexpected', () => {
      expect(() => parseSnapshot(pages, { expectedCount: 53 })).toThrow(/expected 53 notes, found 52/)
    })

    it('when a required field is missing', () => {
      const en = pages.en.replace('title:`Get oriented in a new repository`,', '')
      expect(() => parseSnapshot({ zh: pages.zh, en })).toThrow(/get-oriented-in-a \(en\): missing title/)
    })
  })
})

describe('splitPrompt', () => {
  it('rejects a slot without an example', () => {
    expect(() => splitPrompt('fix {path}', {})).toThrow(/slot \{path\}/)
  })
})

describe('splitWhy', () => {
  it('keeps code inside a link as code', () => {
    expect(splitWhy('see [`CLAUDE.md`](/memory).')).toEqual([
      { kind: 'text', text: 'see ' },
      { kind: 'code', text: 'CLAUDE.md' },
      { kind: 'text', text: '.' },
    ])
  })
})
