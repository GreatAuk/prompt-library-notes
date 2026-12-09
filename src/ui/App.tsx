import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Snapshot } from '../data/snapshot.ts'
import { Flipbook, type FlipbookHandle } from '../flipbook/Flipbook.tsx'
import type { Notebook } from '../notebook/notebook.ts'
import { Contents } from './Contents.tsx'
import { NotePage } from './NotePage.tsx'
import { strings } from './strings.ts'
import { UpdatePrompt } from './UpdatePrompt.tsx'

export function App({ notebook, snapshot }: { notebook: Notebook; snapshot: Snapshot }) {
  const state = useSyncExternalStore(notebook.subscribe, notebook.state)
  const { lang, index, dogEars } = state
  const flip = useRef<FlipbookHandle>(null)
  const [contentsOpen, setContentsOpen] = useState(false)
  const [onlyDogEared, setOnlyDogEared] = useState(false)
  const { notes, labels } = snapshot

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
    document.title = strings[lang].appName
    document.querySelector<HTMLLinkElement>('link[rel=manifest]')?.setAttribute('href', `${import.meta.env.BASE_URL}manifest.${lang}.webmanifest`)
  }, [lang])

  const renderPage = useCallback(
    (i: number) => {
      const note = notes[i]
      return (
        <NotePage
          note={note}
          page={i + 1}
          total={notes.length}
          lang={lang}
          phaseCategory={`${labels[lang].phase[note.phase]} · ${labels[lang].category[note.category]}`}
          dogEared={dogEars.has(note.id)}
          onToggleDogEar={() => {
            // only the page on top receives taps, so it is the current one
            notebook.toggleDogEar()
          }}
          onOpenContents={() => setContentsOpen(true)}
          onRandom={() => flip.current?.flipTo(notebook.randomPage() - 1, 'forward')}
        />
      )
    },
    [notes, labels, lang, dogEars, notebook],
  )

  return (
    <main className="desk">
      <div className="book">
        <Flipbook ref={flip} count={notes.length} index={index} onFlip={(i) => notebook.goTo(i + 1)} renderPage={renderPage} />
        {contentsOpen && (
          <div className="contents-layer">
            <Contents
              lang={lang}
              phases={notebook.contents({ onlyDogEared })}
              currentPhase={notes[index].phase}
              onlyDogEared={onlyDogEared}
              onToggleOnlyDogEared={() => setOnlyDogEared((v) => !v)}
              onToggleLang={() => notebook.setLang(lang === 'zh' ? 'en' : 'zh')}
              onClose={() => setContentsOpen(false)}
              onPick={(page) => {
                setContentsOpen(false)
                if (page !== index + 1) requestAnimationFrame(() => flip.current?.flipTo(page - 1))
              }}
            />
          </div>
        )}
        <UpdatePrompt lang={lang} />
      </div>
    </main>
  )
}
