// The notebook's reading state — current page, dog-ears, language — independent of any UI.
import { LANGS, type Lang, type Note, type Snapshot } from '../data/snapshot.ts'
import type { Storage } from './storage.ts'

const KEYS = { bookmark: 'pln.bookmark', dogEars: 'pln.dogEars', lang: 'pln.lang' } as const

export type ContentsEntry = { id: string; page: number; title: string; starter: number | null; dogEared: boolean; current: boolean }
export type ContentsCategory = { category: string; label: string; entries: ContentsEntry[] }
export type ContentsPhase = { phase: string; label: string; categories: ContentsCategory[] }

export type NotebookState = { readonly index: number; readonly lang: Lang; readonly dogEars: ReadonlySet<string> }

export type Notebook = ReturnType<typeof createNotebook>

type Options = {
  snapshot: Snapshot
  storage: Storage
  /** Browser languages in order of preference, e.g. navigator.languages. */
  languages: readonly string[]
  /** Returns a number in [0, 1). */
  random?: () => number
}

export function createNotebook({ snapshot, storage, languages, random = Math.random }: Options) {
  const { notes } = snapshot
  const total = notes.length
  const pageOf = new Map(notes.map((n, i) => [n.id, i + 1]))
  const listeners = new Set<() => void>()

  let state: NotebookState = {
    index: Math.max(0, (pageOf.get(storage.get(KEYS.bookmark) ?? '') ?? 1) - 1),
    lang: savedLang(storage.get(KEYS.lang)) ?? (languages[0]?.toLowerCase().startsWith('zh') ? 'zh' : 'en'),
    dogEars: new Set(savedIds(storage.get(KEYS.dogEars)).filter((id) => pageOf.has(id))),
  }

  /** Saves only what changed, so a language detected from the browser is not pinned until the reader picks one. */
  function update(next: Partial<NotebookState>) {
    state = { ...state, ...next }
    if (next.index !== undefined) storage.set(KEYS.bookmark, notes[state.index].id)
    if (next.dogEars) storage.set(KEYS.dogEars, JSON.stringify([...state.dogEars]))
    if (next.lang) storage.set(KEYS.lang, state.lang)
    listeners.forEach((l) => l())
  }

  const wrap = (index: number) => ((index % total) + total) % total

  return {
    state: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },

    current(): { note: Note; page: number; total: number } {
      return { note: notes[state.index], page: state.index + 1, total }
    },
    lang: () => state.lang,
    isDogEared: () => state.dogEars.has(notes[state.index].id),

    next: () => update({ index: wrap(state.index + 1) }),
    prev: () => update({ index: wrap(state.index - 1) }),
    /** Page numbers start at 1. */
    goTo(page: number) {
      if (!Number.isInteger(page) || page < 1 || page > total) throw new RangeError(`no page ${page}`)
      if (page - 1 !== state.index) update({ index: page - 1 })
    },
    /** A random page other than the current one, for the caller to flip to. */
    randomPage(): number {
      if (total < 2) return state.index + 1
      for (;;) {
        const page = Math.floor(random() * total) + 1
        if (page !== state.index + 1) return page
      }
    },

    toggleDogEar() {
      const id = notes[state.index].id
      const dogEars = new Set(state.dogEars)
      if (!dogEars.delete(id)) dogEars.add(id)
      update({ dogEars })
    },
    setLang(lang: Lang) {
      if (lang !== state.lang) update({ lang })
    },

    contents({ onlyDogEared }: { onlyDogEared: boolean }): ContentsPhase[] {
      const labels = snapshot.labels[state.lang]
      const phases: ContentsPhase[] = []
      notes.forEach((note, i) => {
        let phase = phases.find((p) => p.phase === note.phase)
        if (!phase) phases.push((phase = { phase: note.phase, label: labels.phase[note.phase], categories: [] }))
        const dogEared = state.dogEars.has(note.id)
        if (onlyDogEared && !dogEared) return
        let category = phase.categories.find((c) => c.category === note.category)
        if (!category) phase.categories.push((category = { category: note.category, label: labels.category[note.category], entries: [] }))
        category.entries.push({
          id: note.id,
          page: i + 1,
          title: note.text[state.lang].title,
          starter: note.starter,
          dogEared,
          current: i === state.index,
        })
      })
      return phases
    },
  }
}

function savedLang(value: string | null): Lang | null {
  return LANGS.find((l) => l === value) ?? null
}

function savedIds(value: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
