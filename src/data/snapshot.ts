export type Lang = 'zh' | 'en'
export const LANGS: readonly Lang[] = ['zh', 'en']

export type PromptSegment = { kind: 'text' | 'slot'; text: string }
export type WhySegment = { kind: 'text' | 'code'; text: string }

export type NoteText = { title: string; prompt: PromptSegment[]; why: WhySegment[] }

export type Note = {
  /** Official stable id: the only key that matches notes across languages and versions. */
  id: string
  phase: string
  category: string
  /** Starter notes are numbered 1–5. */
  starter: number | null
  text: Record<Lang, NoteText>
}

export type Labels = { phase: Record<string, string>; category: Record<string, string> }

export type Snapshot = {
  labels: Record<Lang, Labels>
  /** Official order, which is the notebook's page order. */
  notes: Note[]
}
