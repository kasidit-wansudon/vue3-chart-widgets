import { describe, expect, it } from 'vitest'
import { areaPath, barPath, linePath, runs, thin } from '../src/math/curve'
import { arcPath, percentages, shares, stack } from '../src/math/parts'
import { decimalsOf, linearScale } from '../src/math/scale'

/** Points on a path of M, L and C commands, so that a test can look at the curve and not at its text. */
function sample(d: string): [number, number][] {
  const out: [number, number][] = []
  let x = 0
  let y = 0
  for (const [, command, rest] of d.matchAll(/([MLC])([^MLC]*)/g)) {
    const v = rest!.split(/[ ,]/).map(Number) as [number, number, number, number, number, number]
    if (command !== 'C') out.push([(x = v[0]), (y = v[1])])
    else {
      for (let t = 0.05; t <= 1.0001; t += 0.05) {
        const u = 1 - t
        const mix = (a: number, b: number, c: number, e: number) => u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * e
        out.push([mix(x, v[0], v[2], v[4]), mix(y, v[1], v[3], v[5])])
      }
      x = v[4]
      y = v[5]
    }
  }
  return out
}

describe('axis', () => {
  it('has round ticks without the dust of floating point numbers', () => {
    expect(linearScale([0.1, 0.7]).ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8])
    expect(linearScale([-0.3, 0.3], { count: 6 }).ticks).toEqual([-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3])
    expect(linearScale([-3, 3]).ticks.some((t) => Object.is(t, -0))).toBe(false)
  })

  it('contains every value and stays near the wished number of ticks, for any size of number', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let round = 0; round < 3000; round++) {
      const size = 10 ** Math.floor(random() * 24 - 12)
      const values = Array.from({ length: 1 + Math.floor(random() * 6) }, () => (random() - 0.5) * size)
      const zero = random() < 0.5
      const s = linearScale(values, { zero })
      for (const v of zero ? [...values, 0] : values) {
        expect(s.at(v)).toBeGreaterThanOrEqual(-1e-6)
        expect(s.at(v)).toBeLessThanOrEqual(1 + 1e-6)
      }
      expect(s.ticks.length).toBeGreaterThanOrEqual(2)
      expect(s.ticks.length).toBeLessThanOrEqual(9)
      expect(new Set(s.ticks).size).toBe(s.ticks.length)
    }
  })

  it('gives a flat line room above and below, and an empty or broken series a usable axis', () => {
    expect(linearScale([7, 7]).at(7)).toBeGreaterThan(0.2)
    expect(linearScale([7, 7]).at(7)).toBeLessThan(0.8)
    for (const data of [[], [null], [NaN, Infinity]]) expect(linearScale(data).ticks).toEqual([0, 1])
    expect(linearScale([0, 0], { zero: true }).at(0)).toBe(0)
  })

  it('counts whole things in whole steps', () => {
    expect(linearScale([0, 1, 2]).ticks).toEqual([0, 1, 2])
    expect(linearScale([0, 1.5, 2]).ticks).toContain(0.5)
  })

  it('keeps a fixed range exactly, and ignores one that is upside down', () => {
    const s = linearScale([5, 50], { min: 3, max: 47 })
    expect([s.min, s.max]).toEqual([3, 47])
    expect(s.ticks).toEqual([10, 20, 30, 40])
    expect(s.at(50)).toBeGreaterThan(1)
    expect(linearScale([5, 50], { min: 90 }).at(90)).toBe(0)
    expect(linearScale([5, 50], { min: 60, max: 10 }).ticks).toEqual(linearScale([5, 50]).ticks)
  })

  it('does not hang or break on a fixed range without room in it', () => {
    // Around 1e16 the next number is 2 away, so counting up in steps of 1 would never end.
    expect(linearScale([5], { min: 1e16, max: 1e16 + 2 }).ticks.length).toBeLessThan(10)
    const s = linearScale([3, 9], { max: 0, zero: true })
    expect(s.max).toBe(0)
    expect(s.min).toBeLessThan(0)
  })

  it('survives more values than a call stack', () => {
    expect(linearScale(Array.from({ length: 300_000 }, (_, i) => i)).max).toBe(300_000)
  })

  it('knows how many decimals a step needs', () => {
    expect([0.002, 0.05, 0.1, 1, 20].map(decimalsOf)).toEqual([3, 2, 1, 0, 0])
  })
})

describe('line', () => {
  it('never curves past the values: no dip below zero between two zeros', () => {
    const y = [0, 0, 80, 3, 3, 90, 0]
    const points = y.map((v, i) => ({ x: i * 10, y: v }))
    for (const [x, at] of sample(linePath(points, 'smooth'))) {
      const i = Math.min(5, Math.floor(x / 10 - 1e-9 < 0 ? 0 : x / 10 - 1e-9))
      expect(at).toBeGreaterThanOrEqual(Math.min(y[i]!, y[i + 1]!) - 0.02)
      expect(at).toBeLessThanOrEqual(Math.max(y[i]!, y[i + 1]!) + 0.02)
    }
  })

  it('leaves a gap where a value is missing, and still shows a value that stands alone', () => {
    const p = (x: number) => ({ x, y: 1 })
    expect(runs([null, p(1), p(2), null, null, p(5), null])).toEqual([[p(1), p(2)], [p(5)]])
    expect(linePath([p(1), p(2), null, p(4)])).toBe('M1,1L2,1M4,1h0')
    expect(areaPath([p(1), p(2), null, p(4)], 9)).toBe('M1,1L2,1V9H1Z')
    expect(linePath([])).toBe('')
  })

  it('thins a long series without losing a spike, a hole or the ends', () => {
    const values: (number | null)[] = Array.from({ length: 100_000 }, (_, i) => i % 10)
    values[54_321] = 5000
    values[70_000] = -5000
    values[80_000] = null
    const kept = thin(values, 300)
    expect(kept.length).toBeLessThanOrEqual(300 * 5)
    expect(kept).toEqual([...new Set(kept)].sort((a, b) => a - b))
    for (const i of [0, 54_321, 70_000, 80_000, 99_999]) expect(kept).toContain(i)
    expect(thin([1, 2, 3], 300)).toEqual([0, 1, 2])
  })
})

describe('bars and stacks', () => {
  it('stacks negative values downwards instead of taking them off the positive ones', () => {
    expect(stack([[5, -2], [-3, -4], [2, null]])).toEqual([
      [[0, 5], [0, -2]],
      [[0, -3], [-2, -6]],
      [[5, 7], null],
    ])
  })

  it('rounds only the end that carries the value', () => {
    expect(barPath(0, 0, 20, 50, null)).toBe('M0,0H20V50H0V0Z')
    expect(barPath(0, 0, 20, 50, 'up')).toBe('M4,0H16a4,4 0 0 1 4,4V50H0V4a4,4 0 0 1 4,-4Z')
    expect(barPath(0, 0, 20, 2, 'up')).toContain('a1,1')
  })
})

describe('parts of a whole', () => {
  it('gives percentages that add up to 100', () => {
    expect(percentages([1, 1, 1])).toEqual([33.4, 33.3, 33.3])
    for (let n = 1; n < 60; n++) {
      const sum = percentages(Array.from({ length: n }, (_, i) => (i * 7919) % 101 + 0.37)).reduce((a, b) => a + b, 0)
      expect(sum).toBeCloseTo(100, 8)
    }
    expect(percentages([0, 0])).toEqual([0, 0])
  })

  it('collects the smallest parts and keeps the order of the others', () => {
    const { slices, total } = shares([5, 100, 1, 50, 2], 3)
    expect(slices.map((s) => s.members)).toEqual([[1], [3], [0, 2, 4]])
    expect(total).toBe(158)
    expect(slices.at(-1)!.end).toBe(1)
  })

  it('gives a slice the percentage its values have on their own', () => {
    let seed = 3
    for (let round = 0; round < 200; round++) {
      const values = Array.from({ length: 12 }, () => (seed = (seed * 16807) % 2147483647) % 100)
      const { slices, percents } = shares(values, 5)
      for (const s of slices) expect(s.percent).toBeCloseTo(s.members.reduce((sum, i) => sum + percents[i]!, 0), 8)
      expect(slices.reduce((sum, s) => sum + s.percent, 0)).toBeCloseTo(100, 8)
    }
  })

  it('names negative values as not drawable and skips zeros', () => {
    const { slices, rejected } = shares([4, -1, 0, null, NaN], 8)
    expect(slices).toHaveLength(1)
    expect(rejected).toEqual([1])
  })

  it('draws a single part as a full ring', () => {
    const [start, end] = arcPath(0, 0, 100, 0, 1).match(/^M([\d.,-]+)A.* ([\d.,-]+)L/)!.slice(1).map((p) => Number(p.split(',')[0]))
    // An arc back to its own first point draws nothing.
    expect(start! - end!).toBeGreaterThan(0.001)
  })
})
