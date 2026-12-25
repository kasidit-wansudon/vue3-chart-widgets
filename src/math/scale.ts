export type Value = number | null | undefined

/** NaN, Infinity and undefined come out of divisions and bad JSON. A chart treats them as "no value". */
export const finite = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export interface Scale {
  min: number
  max: number
  ticks: number[]
  /** Distance between ticks; the number of decimals of an axis label follows from it. */
  step: number
  /** Position between 0 (min) and 1 (max). Values outside the domain give positions outside 0..1. */
  at(value: number): number
}

export interface ScaleOptions {
  min?: number
  max?: number
  /** Bars and areas are read by their length, so their axis has to contain zero. */
  zero?: boolean
  /** About how many steps fit. */
  count?: number
}

/** Loops instead of Math.min(...values): spreading a long series overflows the call stack. */
export function extent(values: Iterable<Value>): [number, number] | null {
  let lo = Infinity
  let hi = -Infinity
  for (const v of values) {
    if (finite(v) === null) continue
    if (v! < lo) lo = v!
    if (v! > hi) hi = v!
  }
  return lo > hi ? null : [lo, hi]
}

/** 1, 2 or 5 times a power of ten: the smallest one that needs no more than `count` steps. */
function niceStep(span: number, count: number): number {
  const raw = span / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const factor = [1, 2, 5, 10].find((f) => f * power >= raw * (1 - 1e-9)) ?? 10
  return factor * power
}

export const decimalsOf = (step: number) => Math.min(100, Math.max(0, -Math.floor(Math.log10(step) + 1e-9)))

export function linearScale(values: Iterable<Value>, options: ScaleOptions = {}): Scale {
  const data = Array.isArray(values) ? values : [...values]
  let [lo, hi] = extent(data) ?? [0, 1]
  if (options.zero) {
    lo = Math.min(lo, 0)
    hi = Math.max(hi, 0)
  }
  let fixedMin = finite(options.min)
  let fixedMax = finite(options.max)
  // Upside down, or so narrow that floating point has no numbers left in between.
  if (fixedMin !== null && fixedMax !== null && fixedMax - fixedMin <= Math.abs(fixedMax) * 1e-12) fixedMin = fixedMax = null
  lo = fixedMin ?? (fixedMax !== null ? Math.min(lo, fixedMax) : lo)
  hi = fixedMax ?? Math.max(hi, lo)

  if (hi - lo <= Math.abs(hi) * 1e-12) {
    // One value only: give it room on both sides, or the line lies on the edge of the plot.
    const room = Math.abs(hi) * 0.5 || 1
    if (fixedMin === null && !(options.zero && lo === 0 && fixedMax === null)) lo -= room
    if (fixedMax === null) hi += room
  }

  const count = Math.max(1, options.count ?? 5)
  let step = niceStep(hi - lo, count)
  // Nobody sells half an order: whole numbers get whole ticks.
  if (step < 1 && data.every((v) => finite(v) === null || Number.isInteger(v))) step = 1

  const min = fixedMin ?? Math.floor(lo / step + 1e-9) * step
  const max = fixedMax ?? Math.ceil(hi / step - 1e-9) * step
  const digits = decimalsOf(step)
  const ticks: number[] = []
  // Multiply, do not add up: 0.1 + 0.1 + 0.1 is not 0.3.
  for (let i = Math.ceil(min / step - 1e-9); i * step <= max + step * 1e-9; i++) ticks.push(Number((i * step).toFixed(digits)) + 0)
  return { min, max, ticks, step, at: (v) => (v - min) / (max - min) }
}
