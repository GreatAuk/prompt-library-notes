import type { Lang, Note } from '../data/snapshot.ts'
import { Dice } from './Dice.tsx'
import { strings } from './strings.ts'
import { useFit } from './useFit.ts'

type Props = {
  note: Note
  page: number
  total: number
  lang: Lang
  /** "Phase · Category" in the current language. */
  phaseCategory: string
  dogEared: boolean
  onToggleDogEar(): void
  onOpenContents(): void
  onRandom(): void
}

export function NotePage({ note, page, total, lang, phaseCategory, dogEared, onToggleDogEar, onOpenContents, onRandom }: Props) {
  const t = note.text[lang]
  const s = strings[lang]
  const body = useFit<HTMLDivElement>(`${note.id}:${lang}`)
  return (
    <article className="paper note" lang={lang === 'zh' ? 'zh-CN' : 'en'}>
      <button className="note-head" onClick={onOpenContents} aria-label={s.contents}>
        <span className="note-stamp">{phaseCategory}</span>
      </button>
      <button className={`dogear${dogEared ? ' on' : ''}`} onClick={onToggleDogEar} aria-label={s.dogEar} aria-pressed={dogEared} />
      {note.starter !== null && (
        <span className="note-sticker">
          {s.starter}
          <b>{note.starter}</b>
        </span>
      )}
      <div className="note-body" ref={body}>
        <h1 className="note-tape">
          <span>{t.title}</span>
        </h1>
        <div className="note-hero">
          <p className="note-prompt">
            {t.prompt.map((seg, i) => (seg.kind === 'slot' ? <mark key={i}>{seg.text}</mark> : <span key={i}>{seg.text}</span>))}
          </p>
        </div>
        <p className="note-why">
          {t.why.map((seg, i) => (seg.kind === 'code' ? <code key={i}>{seg.text}</code> : <span key={i}>{seg.text}</span>))}
        </p>
      </div>
      <footer className="note-foot">
        <Dice label={s.randomFlip} onRoll={onRandom} />
        <span className="note-num">
          {page} / {total}
        </span>
      </footer>
    </article>
  )
}
