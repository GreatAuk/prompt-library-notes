import { useRegisterSW } from 'virtual:pwa-register/react'
import type { Lang } from '../data/snapshot.ts'
import { strings } from './strings.ts'

export function UpdatePrompt({ lang }: { lang: Lang }) {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  if (!needRefresh) return null
  return (
    <button className="update" onClick={() => updateServiceWorker(true)}>
      {strings[lang].update}
    </button>
  )
}
