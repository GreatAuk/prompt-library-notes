import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

// Opposite faces sum to 7. The cube sits in a fixed isometric tilt and the result is the top face;
// `POSE` is the cube rotation (rotateX, rotateY) that brings each face to the top.
const POSE: Record<number, [number, number]> = {
  1: [0, 0],
  6: [180, 0],
  3: [90, 0],
  4: [-90, 0],
  2: [90, -90],
  5: [90, 90],
}
const FACE_AT: Record<string, number> = { front: 3, back: 4, right: 2, left: 5, top: 1, bottom: 6 }
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

/** rotateX, rotateY, a final quarter-turn about the vertical axis (varies which sides show), and the rest yaw. */
type Pose = { x: number; y: number; w: number; yaw: number }
type Throw = { id: number; startedAt: number; duration: number; from: Pose; to: Pose; hop: Keyframe[]; shadow: Keyframe[] }

const SPIN_EASE = 'cubic-bezier(0.15, 0.6, 0.25, 1)'
const cubeTransform = (p: Pose) => `rotateY(${p.w}deg) rotateX(${p.x}deg) rotateY(${p.y}deg)`
const tiltTransform = (yaw: number) => `rotateX(-26deg) rotateY(${-36 + yaw}deg)`
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const rand = (min: number, max: number) => min + Math.random() * (max - min)

/** A toss with a random height, a random number of settling bounces, and a random duration. */
function toss() {
  const duration = rand(620, 820)
  const heights = [rand(11, 20)]
  for (let h = heights[0] * rand(0.2, 0.35); h > 1.5 && heights.length < 4; h *= rand(0.25, 0.45)) heights.push(h)
  const hop: Keyframe[] = [{ transform: 'translateY(0)', easing: 'cubic-bezier(.3,.6,.4,1)' }]
  const shadow: Keyframe[] = [{ transform: 'scale(1)', opacity: 0.45 }]
  // the first flight takes most of the time, each later bounce is shorter than the last
  let t = 0
  heights.forEach((h, i) => {
    const span = (i === 0 ? 0.62 : 0.38 / heights.length) * rand(0.85, 1.15)
    hop.push({ transform: `translateY(${-h}px)`, offset: Math.min(0.97, t + span / 2), easing: 'cubic-bezier(.6,0,.9,.5)' })
    shadow.push({ transform: `scale(${1 - h / 38})`, opacity: 0.45 - h / 70, offset: Math.min(0.97, t + span / 2) })
    t = Math.min(0.97, t + span)
    hop.push({ transform: 'translateY(0)', offset: t, easing: 'cubic-bezier(.3,.6,.4,1)' })
    shadow.push({ transform: 'scale(1)', opacity: 0.45, offset: t })
  })
  return { duration, hop, shadow }
}

/** The first angle ≡ base (mod 360) that lies at least `turns` full turns beyond `from`. */
function spinTo(from: number, base: number, turns: number) {
  return base + 360 * (Math.ceil((from - base) / 360) + turns)
}

// Every page carries its own dice, but there is one die: the page you land on shows the same pose, and a toss
// in progress carries over to it while the sheet is still turning.
const REST: Pose = { x: 0, y: 0, w: 0, yaw: 0 }
let current: Throw = { id: 0, startedAt: -Infinity, duration: 0, from: REST, to: REST, hop: [], shadow: [] }
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))
const snapshot = () => current

function throwDice() {
  const [bx, by] = POSE[1 + Math.floor(Math.random() * 6)]
  const bw = 90 * Math.floor(Math.random() * 4)
  const { to: last } = current
  const to: Pose = { x: spinTo(last.x, bx, 2), y: spinTo(last.y, by, 3), w: spinTo(last.w, bw, 1), yaw: rand(-16, 16) }
  current = { id: current.id + 1, startedAt: performance.now(), from: last, to, ...toss() }
  listeners.forEach((l) => l())
}

type Live = { cube: Animation; from: Pose; to: Pose; all: Animation[] }

export function Dice({ label, onRoll }: { label: string; onRoll(): void }) {
  const t = useSyncExternalStore(subscribe, snapshot)
  const [rolling, setRolling] = useState(false)
  const cube = useRef<HTMLSpanElement>(null)
  const tilt = useRef<HTMLSpanElement>(null)
  const hop = useRef<HTMLSpanElement>(null)
  const shadow = useRef<HTMLSpanElement>(null)
  const live = useRef<Live | null>(null)
  const settle = useRef(0)
  useEffect(() => () => clearTimeout(settle.current), [])

  useLayoutEffect(() => {
    if (!cube.current || !tilt.current || !hop.current || !shadow.current) return
    const elapsed = performance.now() - t.startedAt
    // continue from wherever the die is right now if it is still mid-toss
    let from = t.from
    if (live.current?.cube.playState === 'running') {
      const p = live.current.cube.effect?.getComputedTiming().progress ?? 0
      const { from: a, to: b } = live.current
      from = { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), yaw: lerp(a.yaw, b.yaw, p) }
    }
    live.current?.all.forEach((a) => a.cancel())
    live.current = null
    clearTimeout(settle.current)
    setRolling(false)
    if (elapsed >= t.duration) return

    const timing = { duration: t.duration }
    const spin = cube.current.animate([{ transform: cubeTransform(from) }, { transform: cubeTransform(t.to) }], { ...timing, easing: SPIN_EASE })
    const turn = tilt.current.animate([{ transform: tiltTransform(from.yaw) }, { transform: tiltTransform(t.to.yaw) }], { ...timing, easing: SPIN_EASE })
    const all = [spin, turn, hop.current.animate(t.hop, timing), shadow.current.animate(t.shadow, timing)]
    all.forEach((a) => (a.currentTime = elapsed))
    live.current = { cube: spin, from, to: t.to, all }
    setRolling(true)
    settle.current = window.setTimeout(() => setRolling(false), t.duration - elapsed)
  }, [t])

  return (
    <button
      className="note-dice"
      onClick={() => {
        throwDice()
        onRoll()
      }}
      aria-label={label}
    >
      <span className="dice-stage">
        <span className="dice-shadow" ref={shadow} />
        <span className="dice-hop" ref={hop}>
          <span className="dice-tilt" ref={tilt} style={{ transform: tiltTransform(t.to.yaw) }}>
            <span className="dice-cube" ref={cube} style={{ transform: cubeTransform(t.to) }}>
              {Object.entries(FACE_AT).map(([side, n]) => (
                <span key={side} className={`dice-face ${side}`}>
                  {Array.from({ length: 9 }, (_, i) => (
                    <i key={i} className={PIPS[n].includes(i) ? 'pip' : undefined} />
                  ))}
                </span>
              ))}
            </span>
            <span className={`dice-light${rolling ? ' off' : ''}`}>
              <b className="front" />
              <b className="right" />
              <b className="top" />
            </span>
          </span>
        </span>
      </span>
    </button>
  )
}
