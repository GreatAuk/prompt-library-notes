import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import notes from './data/notes.json'
import type { Snapshot } from './data/snapshot.ts'
import './fonts/generated/fonts.css'
import { createNotebook } from './notebook/notebook.ts'
import { browserStorage } from './notebook/storage.ts'
import { App } from './ui/App.tsx'
import './ui/app.css'

const snapshot = notes as Snapshot
const notebook = createNotebook({ snapshot, storage: browserStorage(), languages: navigator.languages ?? [navigator.language] })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App notebook={notebook} snapshot={snapshot} />
  </StrictMode>,
)
