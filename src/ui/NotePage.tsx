import type { Lang, Note } from '../data/snapshot.ts'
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
        <button className="note-dice" onClick={onRandom} aria-label={s.randomFlip}>
          <Dice />
        </button>
        <span className="note-num">
          {page} / {total}
        </span>
      </footer>
    </article>
  )
}

function Dice() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
      <path d="M4.5 5.2c.1-.6.6-1 1.2-1.1l12.4-.4c.7 0 1.3.5 1.3 1.2l.3 12.6c0 .7-.5 1.2-1.2 1.3l-12.5.5c-.7 0-1.2-.5-1.3-1.2z" />
      <circle cx="8.6" cy="8.6" r="1.1" fill="currentColor" />
      <circle cx="12.2" cy="12" r="1.1" fill="currentColor" />
      <circle cx="15.6" cy="15.4" r="1.1" fill="currentColor" />
    </svg>
  )
}
