import { useState } from 'react'
import type { Lang } from '../data/snapshot.ts'
import type { ContentsPhase } from '../notebook/notebook.ts'
import { strings } from './strings.ts'

const TAB_COLORS: Record<string, string> = {
  discover: '#f2c94c',
  design: '#f2994a',
  build: '#6fcf97',
  ship: '#56ccf2',
  operate: '#bb6bd9',
}

type Props = {
  lang: Lang
  phases: ContentsPhase[]
  currentPhase: string
  onlyDogEared: boolean
  onToggleOnlyDogEared(): void
  onToggleLang(): void
  onPick(page: number): void
  onClose(): void
}

export function Contents({ lang, phases, currentPhase, onlyDogEared, onToggleOnlyDogEared, onToggleLang, onPick, onClose }: Props) {
  const s = strings[lang]
  const [open, setOpen] = useState(currentPhase)
  const filled = phases.filter((p) => p.categories.length > 0)
  const chosen = phases.find((p) => p.phase === open) ?? phases[0]
  // filtering to dog-ears: show a tab that has some rather than an empty one
  const phase = chosen.categories.length > 0 ? chosen : (filled[0] ?? chosen)
  const color = (p: string) => ({ '--tab': TAB_COLORS[p] ?? '#ccc' }) as React.CSSProperties
  return (
    <section className="paper contents" aria-label={s.contents}>
      <header className="contents-top">
        <button className="contents-close" onClick={onClose} aria-label={s.close}>
          ✕
        </button>
        <button className={`contents-filter${onlyDogEared ? ' on' : ''}`} onClick={onToggleOnlyDogEared} aria-pressed={onlyDogEared}>
          <span className="contents-fold" aria-hidden />
          {s.onlyDogEared}
        </button>
        <button className="contents-lang" onClick={onToggleLang} aria-label={s.switchLang}>
          {lang === 'zh' ? 'EN' : '中'}
        </button>
      </header>
      <nav className="contents-tabs" role="tablist">
        {phases.map((p) => (
          <button key={p.phase} role="tab" aria-selected={p.phase === phase.phase} className={`contents-tab${p.phase === phase.phase ? ' on' : ''}${p.categories.length ? '' : ' blank'}`} style={color(p.phase)} onClick={() => setOpen(p.phase)}>
            {p.label}
          </button>
        ))}
      </nav>
      <div className="contents-divider" role="tabpanel" style={color(phase.phase)}>
        {phase.categories.map((c) => (
          <div key={c.category} className="contents-category">
            <h2>{c.label}</h2>
            {c.entries.map((e) => (
              <button key={e.id} className={`contents-entry${e.current ? ' current' : ''}`} onClick={() => onPick(e.page)} aria-current={e.current ? 'page' : undefined}>
                <span className="contents-page">{e.page}</span>
                <span className="contents-title">{e.title}</span>
                {e.starter !== null && <span className="contents-starter">{e.starter}</span>}
                {e.dogEared && <span className="contents-dogear" aria-label={s.dogEar} />}
              </button>
            ))}
          </div>
        ))}
        {filled.length === 0 && <p className="contents-empty">{s.empty}</p>}
      </div>
    </section>
  )
}
