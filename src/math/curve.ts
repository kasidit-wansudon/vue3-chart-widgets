export interface Point { x: number; y: number }
export type Shape = 'straight' | 'smooth' | 'stepped'

const n = (v: number) => String(Math.round(v * 100) / 100)

/** Cuts at the missing points. A gap in the data stays a gap; joining it would invent values. */
export function runs(points: readonly (Point | null)[]): Point[][] {
  const out: Point[][] = []
  let run: Point[] = []
  for (const p of [...points, null]) {
    if (p) run.push(p)
    else if (run.length) {
      out.push(run)
      run = []
    }
  }
  return out
}

/**
 * Slopes after Fritsch and Carlson: the curve never leaves the range of its two neighbours.
 * An ordinary Bezier curve swings below zero between 0 and 0, and shows sales that never happened.
 */
function slopes(p: Point[]): number[] {
  const last = p.length - 1
  const d = p.slice(1).map((b, i) => (b.y - p[i]!.y) / (b.x - p[i]!.x))
  return p.map((_, i) => {
    if (i === 0) return d[0]!
    if (i === last) return d[last - 1]!
    const before = d[i - 1]!
    const after = d[i]!
    if (before * after <= 0) return 0
    const h0 = p[i]!.x - p[i - 1]!.x
    const h1 = p[i + 1]!.x - p[i]!.x
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / before + (h1 + 2 * h0) / after)
  })
}

function runPath(p: Point[], shape: Shape): string {
  let d = `M${n(p[0]!.x)},${n(p[0]!.y)}`
  // A single point has no length; with a round line cap this draws a dot.
  if (p.length === 1) return `${d}h0`
  const m = shape === 'smooth' ? slopes(p) : []
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!
    const b = p[i]!
    if (shape === 'stepped') d += `H${n(b.x)}V${n(b.y)}`
    else if (shape === 'smooth') {
      const third = (b.x - a.x) / 3
      d += `C${n(a.x + third)},${n(a.y + m[i - 1]! * third)} ${n(b.x - third)},${n(b.y - m[i]! * third)} ${n(b.x)},${n(b.y)}`
    } else d += `L${n(b.x)},${n(b.y)}`
  }
  return d
}

export const linePath = (points: readonly (Point | null)[], shape: Shape = 'straight') =>
  runs(points).map((run) => runPath(run, shape)).join('')

export const areaPath = (points: readonly (Point | null)[], baseline: number, shape: Shape = 'straight') =>
  runs(points)
    .filter((run) => run.length > 1)
    .map((run) => `${runPath(run, shape)}V${n(baseline)}H${n(run[0]!.x)}Z`)
    .join('')

/**
 * Indexes worth drawing when there are more points than pixels: first, lowest, highest and last of every
 * pixel column. The picture is the same as with all points, and a spike of one value cannot disappear.
 */
export function thin(values: readonly (number | null)[], columns: number): number[] {
  if (values.length <= columns * 4) return values.map((_, i) => i)
  const keep: number[] = []
  for (let c = 0; c < columns; c++) {
    const from = Math.floor((c * values.length) / columns)
    const to = Math.floor(((c + 1) * values.length) / columns)
    let low = -1
    let high = -1
    let gap = -1
    for (let i = from; i < to; i++) {
      const v = values[i]
      if (v == null) gap = i
      else {
        if (low < 0 || v < values[low]!) low = i
        if (high < 0 || v > values[high]!) high = i
      }
    }
    keep.push(...[...new Set([from, low, high, gap, to - 1])].filter((i) => i >= 0).sort((a, b) => a - b))
  }
  return keep
}

/** A bar with round corners at its data end only. `end` is the side the value points to. */
export function barPath(x: number, y: number, w: number, h: number, end: 'up' | 'down' | 'left' | 'right' | null): string {
  const r = end ? Math.min(4, w / 2, h / 2) : 0
  const round = { up: [r, r, 0, 0], right: [0, r, r, 0], down: [0, 0, r, r], left: [r, 0, 0, r] }
  const [tl, tr, br, bl] = (end ? round[end] : [0, 0, 0, 0]) as [number, number, number, number]
  const corner = (c: number, dx: number, dy: number) => (c ? `a${n(c)},${n(c)} 0 0 1 ${n(dx * c)},${n(dy * c)}` : '')
  return (
    `M${n(x + tl)},${n(y)}H${n(x + w - tr)}${corner(tr, 1, 1)}V${n(y + h - br)}${corner(br, -1, 1)}` +
    `H${n(x + bl)}${corner(bl, -1, -1)}V${n(y + tl)}${corner(tl, 1, -1)}Z`
  )
}
