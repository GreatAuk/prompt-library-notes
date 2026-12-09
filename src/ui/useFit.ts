import { useLayoutEffect, useRef } from 'react'

const MIN = 0.7
const STEP = 0.03

/** Shrinks the element's `--fit` (1 → 0.7) until its content no longer overflows it. */
export function useFit<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      let f = 1
      el.style.setProperty('--fit', '1')
      while (el.scrollHeight > el.clientHeight + 1 && f > MIN) {
        f = Math.max(MIN, f - STEP)
        el.style.setProperty('--fit', f.toFixed(2))
      }
    }
    fit()
    let live = true
    document.fonts?.ready.then(() => live && fit())
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => {
      live = false
      ro.disconnect()
    }
  }, [key])
  return ref
}
