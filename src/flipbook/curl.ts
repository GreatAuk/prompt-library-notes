// Geometry of a page curled from its bottom-right corner, as if turned around a spine on the left edge.
// `s` is how far the sheet has turned: 0 = lying flat, width = turned over completely.

type Point = { x: number; y: number }

export type Curl = {
  /** clip-path for the turning sheet's face: the part still lying flat. */
  face: string
  /** clip-path for the lifted part, in page coordinates (used for the back and the shadow under it). */
  lifted: string
  /** CSS transform that mirrors the lifted part across the fold line, giving the sheet's back. */
  back: string
  /** The fold line: a point on it and the angle (deg) of its normal, pointing into the lifted part. */
  fold: { x: number; y: number; angle: number }
}

export function curl(width: number, height: number, s: number): Curl | null {
  if (s <= 0.5) return null
  const corner = { x: width, y: height }
  // the corner travels along a low arc while the sheet turns
  let p = { x: width - 2 * s, y: height - 0.1 * height * Math.sin((Math.PI * Math.min(s, width)) / width) }
  // the sheet is bound at the spine: its corner can't move further than `width` from the spine's bottom
  const fromSpine = { x: p.x, y: p.y - height }
  const reach = Math.hypot(fromSpine.x, fromSpine.y)
  if (reach > width) p = { x: (fromSpine.x * width) / reach, y: height + (fromSpine.y * width) / reach }

  const len = Math.hypot(corner.x - p.x, corner.y - p.y)
  if (len < 1) return null
  const n = { x: (corner.x - p.x) / len, y: (corner.y - p.y) / len }
  const m = { x: (corner.x + p.x) / 2, y: (corner.y + p.y) / 2 }
  const side = (q: Point) => (q.x - m.x) * n.x + (q.y - m.y) * n.y

  const rect = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ]
  const face = clip(rect, (q) => -side(q))
  const lifted = clip(rect, side)

  const d = m.x * n.x + m.y * n.y
  const a = 1 - 2 * n.x * n.x
  const b = -2 * n.x * n.y
  const dd = 1 - 2 * n.y * n.y
  return {
    face: polygon(face),
    lifted: polygon(lifted),
    back: `matrix(${a}, ${b}, ${b}, ${dd}, ${2 * d * n.x}, ${2 * d * n.y})`,
    fold: { x: m.x, y: m.y, angle: (Math.atan2(n.y, n.x) * 180) / Math.PI },
  }
}

/** Keeps the part of a convex polygon where `inside(q) >= 0` (one Sutherland–Hodgman pass). */
function clip(poly: Point[], inside: (q: Point) => number): Point[] {
  const out: Point[] = []
  poly.forEach((cur, i) => {
    const prev = poly[(i + poly.length - 1) % poly.length]
    const dc = inside(cur)
    const dp = inside(prev)
    if (dc >= 0 !== dp >= 0) {
      const t = dp / (dp - dc)
      out.push({ x: prev.x + (cur.x - prev.x) * t, y: prev.y + (cur.y - prev.y) * t })
    }
    if (dc >= 0) out.push(cur)
  })
  return out
}

function polygon(points: Point[]) {
  if (points.length < 3) return 'polygon(0 0, 0 0, 0 0)'
  return `polygon(${points.map((q) => `${q.x.toFixed(2)}px ${q.y.toFixed(2)}px`).join(', ')})`
}
