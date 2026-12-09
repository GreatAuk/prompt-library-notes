import { describe, expect, it } from 'vitest'
import type { Note, Snapshot } from '../data/snapshot.ts'
import { createNotebook } from './notebook.ts'
import { memoryStorage } from './storage.ts'

const note = (id: string, phase: string, category: string, starter: number | null = null): Note => ({
  id,
  phase,
  category,
  starter,
  text: {
    zh: { title: `${id}-zh`, prompt: [{ kind: 'text', text: 'p' }], why: [] },
    en: { title: `${id}-en`, prompt: [{ kind: 'text', text: 'p' }], why: [] },
  },
})

const snapshot: Snapshot = {
  labels: {
    zh: { phase: { discover: '发现', build: '构建' }, category: { Onboard: '入职', Understand: '理解', Test: '测试' } },
    en: { phase: { discover: 'Discover', build: 'Build' }, category: { Onboard: 'Onboard', Understand: 'Understand', Test: 'Test' } },
  },
  notes: [
    note('a', 'discover', 'Onboard', 1),
    note('b', 'discover', 'Understand'),
    note('c', 'discover', 'Understand', 2),
    note('d', 'build', 'Test'),
  ],
}

const open = ({ storage = memoryStorage(), languages = ['en-US'], random = (): number => 0 } = {}) =>
  createNotebook({ snapshot, storage, languages, random })

describe('notebook', () => {
  it('opens on page 1 the first time', () => {
    const nb = open()
    expect(nb.current()).toMatchObject({ page: 1, total: 4, note: { id: 'a' } })
  })

  it('flips forward and backward, wrapping around both ends', () => {
    const nb = open()
    nb.prev()
    expect(nb.current().page).toBe(4)
    nb.next()
    expect(nb.current().page).toBe(1)
    nb.next()
    expect(nb.current().note.id).toBe('b')
  })

  it('jumps to a page', () => {
    const nb = open()
    nb.goTo(3)
    expect(nb.current().note.id).toBe('c')
  })

  it('never lands a random flip on the current page', () => {
    const rolls = [0.1, 0.1, 0.6]
    const nb = open({ random: () => rolls.shift()! })
    // 0.1 → page 1 (current) is rerolled; 0.6 → page 3
    expect(nb.randomPage()).toBe(3)
    expect(nb.current().page).toBe(1)
  })

  it('dog-ears the current page and undoes it', () => {
    const nb = open()
    nb.toggleDogEar()
    expect(nb.isDogEared()).toBe(true)
    nb.toggleDogEar()
    expect(nb.isDogEared()).toBe(false)
  })

  it('restores bookmark and dog-ears on reopen', () => {
    const storage = memoryStorage()
    const first = open({ storage })
    first.goTo(2)
    first.toggleDogEar()
    first.goTo(3)
    const again = open({ storage })
    expect(again.current().note.id).toBe('c')
    again.goTo(2)
    expect(again.isDogEared()).toBe(true)
  })

  it('falls back to page 1 when the bookmarked note no longer exists, and drops stale dog-ears', () => {
    const storage = memoryStorage({ 'pln.bookmark': 'gone', 'pln.dogEars': '["gone","b"]' })
    const nb = open({ storage })
    expect(nb.current().page).toBe(1)
    const marked = nb.contents({ onlyDogEared: true }).flatMap((p) => p.categories.flatMap((c) => c.entries.map((e) => e.id)))
    expect(marked).toEqual(['b'])
  })

  it('survives corrupt saved data', () => {
    const nb = open({ storage: memoryStorage({ 'pln.dogEars': '{not json', 'pln.lang': 'fr' }) })
    expect(nb.isDogEared()).toBe(false)
    expect(nb.lang()).toBe('en')
  })

  it('picks Chinese for zh browsers and English otherwise, the first time', () => {
    expect(open({ languages: ['zh-TW', 'en'] }).lang()).toBe('zh')
    expect(open({ languages: ['en-GB', 'zh-CN'] }).lang()).toBe('en')
    expect(open({ languages: [] }).lang()).toBe('en')
  })

  it('keeps following the browser language until the reader picks one', () => {
    const storage = memoryStorage()
    const nb = open({ storage, languages: ['zh-CN'] })
    nb.next()
    nb.toggleDogEar()
    expect(open({ storage, languages: ['en-US'] }).lang()).toBe('en')
  })

  it('remembers the chosen language and keeps bookmark and dog-ears when switching', () => {
    const storage = memoryStorage()
    const nb = open({ storage, languages: ['zh-CN'] })
    nb.goTo(2)
    nb.toggleDogEar()
    nb.setLang('en')
    expect(nb.current().note.id).toBe('b')
    expect(nb.isDogEared()).toBe(true)
    expect(open({ storage, languages: ['zh-CN'] }).lang()).toBe('en')
  })

  it('lists contents by phase then category with page, current, starter and dog-ear marks', () => {
    const nb = open({ languages: ['zh'] })
    nb.goTo(3)
    nb.toggleDogEar()
    expect(nb.contents({ onlyDogEared: false })).toEqual([
      {
        phase: 'discover',
        label: '发现',
        categories: [
          { category: 'Onboard', label: '入职', entries: [{ id: 'a', page: 1, title: 'a-zh', starter: 1, dogEared: false, current: false }] },
          {
            category: 'Understand',
            label: '理解',
            entries: [
              { id: 'b', page: 2, title: 'b-zh', starter: null, dogEared: false, current: false },
              { id: 'c', page: 3, title: 'c-zh', starter: 2, dogEared: true, current: true },
            ],
          },
        ],
      },
      {
        phase: 'build',
        label: '构建',
        categories: [{ category: 'Test', label: '测试', entries: [{ id: 'd', page: 4, title: 'd-zh', starter: null, dogEared: false, current: false }] }],
      },
    ])
  })

  it('filters contents to dog-eared pages, keeping every phase tab', () => {
    const nb = open()
    nb.goTo(3)
    nb.toggleDogEar()
    const contents = nb.contents({ onlyDogEared: true })
    expect(contents.map((p) => p.phase)).toEqual(['discover', 'build'])
    expect(contents[0].categories).toEqual([
      { category: 'Understand', label: 'Understand', entries: [expect.objectContaining({ id: 'c' })] },
    ])
    expect(contents[1].categories).toEqual([])
  })

  it('notifies subscribers on change', () => {
    const nb = open()
    let calls = 0
    const off = nb.subscribe(() => calls++)
    nb.next()
    nb.toggleDogEar()
    off()
    nb.next()
    expect(calls).toBe(2)
  })
})
