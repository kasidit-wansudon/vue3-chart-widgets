import { finite, type Value } from './scale'

/** Start and end of every segment. Negative values grow down from zero and do not eat into positive ones. */
export function stack(series: readonly (readonly Value[])[]): ([number, number] | null)[][] {
  const up: number[] = []
  const down: number[] = []
  return series.map((values) =>
    Array.from(values, (raw, i) => {
      const v = finite(raw)
      if (v === null) return null
      const sums = v < 0 ? down : up
      const start = sums[i] ?? 0
      sums[i] = start + v
      return [start, start + v]
    }),
  )
}

export interface Slice {
  /** Positions in the original data; more than one for the slice that collects the small ones. */
  members: number[]
  value: number
  /** All slices together give exactly 100, and each one is the sum of its members in `percents`. */
  percent: number
  /** Parts of a full turn, 0 to 1. */
  start: number
  end: number
}

export interface Shares {
  total: number
  slices: Slice[]
  /** One for every value in the data, so that the table shows the same as the legend. */
  percents: number[]
  /** Values that a part of a whole cannot have. The chart says so instead of hiding them. */
  rejected: number[]
}

/** Rounds so that the parts still add up to 100 (largest remainder): 33.4 + 33.3 + 33.3, not 99.9. */
export function percentages(values: readonly number[], precision = 1): number[] {
  const units = 100 * 10 ** precision
  const total = values.reduce((a, b) => a + b, 0)
  if (!(total > 0)) return values.map(() => 0)
  const exact = values.map((v) => (v / total) * units)
  const whole = exact.map(Math.floor)
  let missing = units - whole.reduce((a, b) => a + b, 0)
  const byRemainder = exact.map((_, i) => i).sort((a, b) => exact[b]! - whole[b]! - (exact[a]! - whole[a]!) || a - b)
  for (const i of byRemainder) if (missing-- > 0) whole[i]!++
  return whole.map((u) => u / 10 ** precision)
}

export function shares(values: readonly Value[], maxSlices: number): Shares {
  const rejected: number[] = []
  let kept: { members: number[]; value: number }[] = []
  values.forEach((raw, i) => {
    const value = finite(raw)
    if (value !== null && value < 0) rejected.push(i)
    else if (value) kept.push({ members: [i], value })
  })
  if (kept.length > maxSlices) {
    const bySize = [...kept].sort((a, b) => b.value - a.value)
    const small = new Set(bySize.slice(Math.max(1, maxSlices) - 1))
    const rest = kept.filter((s) => small.has(s))
    kept = kept.filter((s) => !small.has(s))
    kept.push({ members: rest.flatMap((s) => s.members), value: rest.reduce((sum, s) => sum + s.value, 0) })
  }
  const total = kept.reduce((sum, s) => sum + s.value, 0)
  const percents = percentages(values.map((v) => Math.max(0, finite(v) ?? 0)))
  let turn = 0
  const slices = kept.map((s, i) => {
    const start = turn
    turn = i === kept.length - 1 ? 1 : turn + s.value / total
    const percent = s.members.reduce((sum, m) => sum + percents[m]!, 0)
    return { ...s, percent: Number(percent.toFixed(1)), start, end: turn }
  })
  return { total, slices, percents, rejected }
}

/** Ring segment between two radii. `from` and `to` are parts of a turn, clockwise from the top. */
export function arcPath(c: number, inner: number, outer: number, from: number, to: number): string {
  // SVG draws nothing for an arc that ends where it starts, so a full ring stops just before.
  const end = Math.min(to, from + 0.99999)
  const at = (r: number, turn: number) => {
    const a = turn * 2 * Math.PI
    return `${(c + r * Math.sin(a)).toFixed(3)},${(c - r * Math.cos(a)).toFixed(3)}`
  }
  const large = end - from > 0.5 ? 1 : 0
  const outside = `M${at(outer, from)}A${outer},${outer} 0 ${large} 1 ${at(outer, end)}`
  return inner > 0 ? `${outside}L${at(inner, end)}A${inner},${inner} 0 ${large} 0 ${at(inner, from)}Z` : `${outside}L${c},${c}Z`
}
