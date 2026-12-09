// A page-curl flipbook. Shows the current page with both neighbours pre-rendered underneath, and can
// curl one sheet towards any target page (next, previous, random, a pick from the contents).
// Why not a library: docs/adr/0002-own-page-curl.md.
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { curl } from './curl.ts'
import './flipbook.css'

export type Direction = 'forward' | 'backward'
export type FlipbookHandle = { flipTo(target: number, direction?: Direction): void }

type Props = {
  count: number
  index: number
  /** Called once a curl has finished on a new page. */
  onFlip(index: number): void
  renderPage(index: number): ReactNode
  ref?: Ref<FlipbookHandle>
}

type Turn = { from: number; to: number; direction: Direction }

const EDGE = 0.22
const DRAG_START = 10
const COMMIT_SHARE = 0.25
const COMMIT_SPEED = 0.35 // px per ms

const wrap = (i: number, n: number) => ((i % n) + n) % n
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const easeOut = (t: number) => 1 - (1 - t) ** 3

export function Flipbook({ count, index, onFlip, renderPage, ref }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const pages = useRef(new Map<number, HTMLDivElement>())
  const flap = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLDivElement>(null)
  const shadeLine = useRef<HTMLDivElement>(null)
  const [turn, setTurn] = useState<Turn | null>(null)
  const turnRef = useRef<Turn | null>(null)
  const amount = useRef(0) // `s` in curl(): how far the turning sheet is turned over
  const animating = useRef(false)
  const onFlipRef = useRef(onFlip)
  onFlipRef.current = onFlip

  const size = () => {
    const r = root.current!.getBoundingClientRect()
    return { w: r.width, h: r.height }
  }

  /** The sheet that moves: the current page when turning forward, the target when turning back. */
  const sheetIndex = (t: Turn) => (t.direction === 'forward' ? t.from : t.to)

  const draw = useCallback(() => {
    const t = turnRef.current
    if (!t) return
    const { w, h } = size()
    const sheet = pages.current.get(sheetIndex(t))
    const c = curl(w, h, amount.current)
    const hidden = 'polygon(0 0, 0 0, 0 0)'
    if (sheet) sheet.style.clipPath = c ? c.face : 'none'
    if (flap.current) {
      flap.current.style.clipPath = c ? c.lifted : hidden
      flap.current.style.transform = c ? c.back : 'none'
    }
    if (shade.current && shadeLine.current) {
      shade.current.style.clipPath = c ? c.lifted : hidden
      if (c) shadeLine.current.style.transform = `translate(${c.fold.x}px, ${c.fold.y}px) rotate(${c.fold.angle}deg)`
    }
  }, [])

  const begin = useCallback(
    (t: Turn) => {
      turnRef.current = t
      amount.current = t.direction === 'forward' ? 0 : size().w
      setTurn(t)
    },
    [],
  )

  const finish = useCallback((completed: boolean) => {
    const t = turnRef.current!
    const sheet = pages.current.get(sheetIndex(t))
    if (sheet) sheet.style.clipPath = ''
    turnRef.current = null
    animating.current = false
    setTurn(null)
    if (completed) onFlipRef.current(t.to)
  }, [])

  /** Animates the turning sheet to lying flat (0) or turned over (w), then settles the page. */
  const settle = useCallback(
    (to: 'over' | 'flat', ease: (t: number) => number) => {
      const t = turnRef.current
      if (!t) return
      const { w } = size()
      const start = amount.current
      const end = to === 'over' ? w : 0
      const completed = (t.direction === 'forward') === (to === 'over')
      const duration = 160 + 520 * (Math.abs(end - start) / w)
      const t0 = performance.now()
      animating.current = true
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / duration)
        amount.current = start + (end - start) * ease(k)
        draw()
        if (k < 1) requestAnimationFrame(step)
        else finish(completed)
      }
      requestAnimationFrame(step)
    },
    [draw, finish],
  )

  const flipTo = useCallback(
    (target: number, direction?: Direction) => {
      if (turnRef.current || target === index || target < 0 || target >= count) return
      const dir = direction ?? (target === wrap(index - 1, count) ? 'backward' : 'forward')
      begin({ from: index, to: target, direction: dir })
      pendingSettle.current = dir === 'forward' ? 'over' : 'flat'
    },
    [begin, count, index],
  )
  const pendingSettle = useRef<'over' | 'flat' | null>(null)

  useImperativeHandle(ref, () => ({ flipTo }), [flipTo])

  // once the turn's pages are mounted, draw the first frame and run a programmatic curl
  useLayoutEffect(() => {
    if (!turn) return
    draw()
    const to = pendingSettle.current
    if (to) {
      pendingSettle.current = null
      settle(to, easeInOut)
    }
  }, [turn, draw, settle])

  // gestures: drag to curl, tap an edge to flip; controls inside the page keep their taps
  useEffect(() => {
    const el = root.current!
    let gesture: { id: number; x: number; y: number; t: number; dragging: boolean; lastX: number; lastT: number; vx: number } | null = null

    const down = (e: PointerEvent) => {
      if (turnRef.current || gesture || e.button > 0) return
      if ((e.target as Element).closest('button, a, [data-no-flip]')) return
      gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dragging: false, lastX: e.clientX, lastT: e.timeStamp, vx: 0 }
    }
    const move = (e: PointerEvent) => {
      if (!gesture || e.pointerId !== gesture.id) return
      const dx = e.clientX - gesture.x
      const dy = e.clientY - gesture.y
      if (!gesture.dragging) {
        if (Math.abs(dx) < DRAG_START || Math.abs(dx) < Math.abs(dy)) return
        if (turnRef.current) return void (gesture = null)
        gesture.dragging = true
        el.setPointerCapture(e.pointerId)
        const direction: Direction = dx < 0 ? 'forward' : 'backward'
        begin({ from: index, to: wrap(index + (direction === 'forward' ? 1 : -1), count), direction })
      }
      const dt = e.timeStamp - gesture.lastT
      if (dt > 0) gesture.vx = (e.clientX - gesture.lastX) / dt
      gesture.lastX = e.clientX
      gesture.lastT = e.timeStamp
      const t = turnRef.current
      if (!t || animating.current) return
      const { w } = size()
      amount.current = Math.max(0, Math.min(w, t.direction === 'forward' ? -dx : w - dx))
      draw()
    }
    const up = (e: PointerEvent) => {
      if (!gesture || e.pointerId !== gesture.id) return
      const g = gesture
      gesture = null
      const t = turnRef.current
      if (g.dragging && t && !animating.current) {
        const { w } = size()
        const turned = t.direction === 'forward' ? amount.current : w - amount.current
        const fling = t.direction === 'forward' ? -g.vx : g.vx
        const commit = e.type === 'pointerup' && (turned > w * COMMIT_SHARE || fling > COMMIT_SPEED)
        settle((t.direction === 'forward') === commit ? 'over' : 'flat', easeOut)
        return
      }
      if (g.dragging || e.type !== 'pointerup') return
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      if (x < EDGE) flipTo(wrap(index - 1, count), 'backward')
      else if (x > 1 - EDGE) flipTo(wrap(index + 1, count), 'forward')
    }

    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
  }, [begin, count, draw, flipTo, index, settle])

  const shown = new Set([wrap(index - 1, count), index, wrap(index + 1, count)])
  if (turn) shown.add(turn.to)
  const layer = (i: number) => {
    if (!turn) return i === index ? 2 : 0
    if (i === sheetIndex(turn)) return 2
    return i === (turn.direction === 'forward' ? turn.to : turn.from) ? 1 : 0
  }

  return (
    <div className="flipbook" ref={root}>
      {[...shown].map((i) => (
        <div
          key={i}
          className="flipbook-page"
          style={{ zIndex: layer(i), visibility: layer(i) ? 'visible' : 'hidden' }}
          aria-hidden={layer(i) !== 2 || undefined}
          ref={(el) => {
            if (el) pages.current.set(i, el)
            else pages.current.delete(i)
          }}
        >
          {renderPage(i)}
        </div>
      ))}
      {turn && (
        <>
          <div className="flipbook-shade" ref={shade}>
            <div className="flipbook-shade-line" ref={shadeLine} />
          </div>
          <div className="flipbook-flap-shadow">
            <div className="flipbook-flap" ref={flap} />
          </div>
        </>
      )}
    </div>
  )
}
