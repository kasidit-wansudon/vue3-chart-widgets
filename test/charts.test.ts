import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, ref, type Component } from 'vue'
import { BarChart, chartWidgets, DoughnutChart, GaugeWidget, HeatmapChart, KpiCard, LineChart, PieChart, SparklineChart, thai, type ChartOptions } from '../src'
import { allowMotion } from './setup'

let close = () => {}
function show(component: Component, props: object, options?: ChartOptions, slots?: Record<string, (props: never) => unknown>) {
  close()
  const root = document.body.appendChild(document.createElement('div'))
  const app = createApp({ render: () => h(component, { ...props }, slots as never) }).use(chartWidgets, options)
  app.mount(root)
  close = () => {
    app.unmount()
    root.remove()
    close = () => {}
  }
  const all = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)]
  const texts = (selector: string) => all(selector).map((e) => e.textContent!.trim().replace(/\s+/g, ' '))
  return {
    root, all, texts,
    async click(text: string) {
      all('button').find((b) => b.textContent!.trim() === text)!.click()
      await nextTick()
    },
    async press(...keys: string[]) {
      for (const key of keys) {
        all('.cw-plot')[0]!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
        await nextTick()
      }
    },
    async point(x: number, y: number, type = 'pointermove', pointerType = 'mouse') {
      const event = new MouseEvent(type, { clientX: x, clientY: y, bubbles: type !== 'pointerleave' })
      Object.defineProperty(event, 'pointerType', { value: pointerType })
      all('.cw-plot svg')[0]!.dispatchEvent(event)
      await nextTick()
    },
    table: () => all('tr').map((tr) => [...tr.children].map((c) => c.textContent)),
    spoken: () => root.querySelector('[aria-live]')!.textContent,
  }
}
afterEach(() => {
  close()
  allowMotion(false)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const labels = ['Jan', 'Feb', 'Mar']
const two = [{ label: 'Revenue', data: [100, null, 300] }, { label: 'Costs', data: [50, 60, 70] }]
const heights = (d: string) => [...d.matchAll(/[ML][\d.]+,([\d.]+)/g)].map((m) => Number(m[1]))

/** Edges of a bar, found by following its outline. */
function box(d: string) {
  let x = 0
  let y = 0
  const xs: number[] = []
  const ys: number[] = []
  for (const [, command, rest] of d.matchAll(/([MHVa])([^MHVaZ]*)/g)) {
    const v = rest!.split(/[ ,]/).map(Number)
    if (command === 'M') [x, y] = v as [number, number]
    else if (command === 'H') x = v[0]!
    else if (command === 'V') y = v[0]!
    else (x += v.at(-2)!), (y += v.at(-1)!)
    xs.push(x)
    ys.push(y)
  }
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
}

describe('table alternative', () => {
  it('holds every value, says what is missing, and uses the same text as the tooltip', async () => {
    const c = show(LineChart, { title: 'Money', labels, datasets: two, tooltipFormat: (v: number, at: { series: string; label: string }) => `${v} (${at.series}, ${at.label})` })
    await c.click('Show as table')
    expect(c.table()).toEqual([
      ['Category', 'Revenue', 'Costs'],
      ['Jan', '100 (Revenue, Jan)', '50 (Costs, Jan)'],
      ['Feb', '–', '60 (Costs, Feb)'],
      ['Mar', '300 (Revenue, Mar)', '70 (Costs, Mar)'],
    ])
    await c.click('Show as chart')
    expect(c.all('table')).toHaveLength(0)
  })

  it('lists series that the legend has hidden: the legend changes the picture, not the data', async () => {
    const c = show(BarChart, { labels, datasets: two })
    await c.click('Costs')
    await c.click('Show as table')
    expect(c.table().slice(0, 2)).toEqual([['Category', 'Revenue', 'Costs'], ['Jan', '100', '50']])
  })

  it('opens long data in portions', async () => {
    const c = show(LineChart, { labels: [], datasets: [{ label: 'a', data: Array.from({ length: 450 }, (_, i) => i) }] })
    await c.click('Show as table')
    expect(c.all('tbody tr')).toHaveLength(200)
    await c.click('Show 200 more')
    await c.click('Show 50 more')
    expect(c.all('tbody tr')).toHaveLength(450)
    expect(c.table().at(-1)).toEqual(['#450', '449'])
  })
})

describe('keyboard and pointer', () => {
  it('walks the values with the arrow keys, stops at the ends and speaks them', async () => {
    const c = show(LineChart, { title: 'Money', labels, datasets: two })
    await c.press('ArrowRight')
    expect(c.spoken()).toBe('Jan: Revenue 100, Costs 50')
    await c.press('ArrowRight')
    expect(c.spoken()).toBe('Feb: Revenue –, Costs 60')
    await c.press('End', 'ArrowRight', 'ArrowRight')
    expect(c.spoken()).toBe('Mar: Revenue 300, Costs 70')
    await c.press('Escape')
    expect(c.all('.cw-tip')).toHaveLength(0)
  })

  it('moves in two directions on a heatmap and does not run over the end of a row', async () => {
    const c = show(HeatmapChart, { data: [[1, 2], [3, null]], xLabels: ['a', 'b'], yLabels: ['Mon', 'Tue'] })
    await c.press('Home', 'ArrowRight', 'ArrowRight')
    expect(c.spoken()).toBe('Mon, b: 2')
    await c.press('ArrowDown', 'ArrowDown')
    expect(c.spoken()).toBe('Tue, b: –')
  })

  it('takes the nearest point under the mouse, silently', async () => {
    const c = show(LineChart, { labels, datasets: two })
    await c.point(330, 50)
    expect(c.texts('.cw-tip-title')).toEqual(['Feb'])
    expect(c.spoken()).toBe('')
    await c.point(9999, 50)
    expect(c.texts('.cw-tip-title')).toEqual(['Mar'])
    await c.point(0, 0, 'pointerleave')
    expect(c.all('.cw-tip')).toHaveLength(0)
  })

  it('keeps the value after a finger has left', async () => {
    const c = show(LineChart, { labels, datasets: two })
    await c.point(330, 50, 'pointerdown', 'touch')
    await c.point(330, 50, 'pointerleave', 'touch')
    expect(c.texts('.cw-tip-title')).toEqual(['Feb'])
  })

  it('forgets the selected value when the data gets shorter', async () => {
    const data = reactive([1, 2, 3])
    const c = show(LineChart, { labels: [], datasets: [{ label: 'a', data }] })
    await c.press('End')
    data.length = 1
    await nextTick()
    data.push(8, 9)
    await nextTick()
    expect(c.all('.cw-tip')).toHaveLength(0)
  })
})

describe('series', () => {
  it('keep their colour when others are hidden, and come back when the last one is clicked', async () => {
    const c = show(LineChart, { labels, datasets: two })
    const colours = () => c.all('.cw-line').map((p) => p.style.stroke)
    await c.click('Revenue')
    expect(colours()).toEqual(['var(--cw-series-2)'])
    await c.click('Costs')
    expect(colours()).toEqual(['var(--cw-series-1)', 'var(--cw-series-2)'])
  })

  it('stay hidden when the datasets are reordered', async () => {
    const datasets = ref(two)
    const c = show({ render: () => h(LineChart, { labels, datasets: datasets.value }) }, {})
    await c.click('Costs')
    datasets.value = [...two].reverse()
    await nextTick()
    expect(c.all('.cw-legend button').map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
  })

  it('may share a name', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const c = show(BarChart, { labels: ['x'], datasets: [{ label: 'a', data: [1] }, { label: 'a', data: [2] }] })
    expect(c.all('.cw-bar')).toHaveLength(2)
    await c.click('a')
    expect(c.all('.cw-bar')).toHaveLength(1)
    expect(warn).not.toHaveBeenCalled()
  })

  it('show up when a value is pushed into reactive data', async () => {
    const data = reactive([1, 2])
    const c = show(LineChart, { labels: [], datasets: [{ label: 'a', data }], smooth: false })
    data.push(3)
    await nextTick()
    expect(heights(c.all('.cw-line')[0]!.getAttribute('d')!)).toHaveLength(3)
  })

  it('treat labels as text, not as HTML', async () => {
    const evil = '<img src=x onerror=alert(1)>'
    const c = show(BarChart, { title: evil, labels: [evil], datasets: [{ label: evil, data: [1] }, { label: 'b', data: [1] }], tooltipFormat: () => evil })
    await c.press('Home')
    await c.click('Show as table')
    expect(c.all('img')).toHaveLength(0)
  })

  it('survive NaN, Infinity, no data and no labels', () => {
    const c = show(LineChart, { labels, datasets: [{ label: 'a', data: [NaN, 5, Infinity] }] })
    expect(c.root.innerHTML).not.toMatch(/NaN|Infinity/)
    expect(show(LineChart, { labels: [], datasets: [] }).texts('.cw-empty')).toEqual(['No data'])
    expect(show(BarChart, { labels, datasets: [{ label: 'a', data: [null] }] }).texts('.cw-empty')).toEqual(['No data'])
    expect(show(HeatmapChart, { data: [], xLabels: [], yLabels: [] }).texts('.cw-empty')).toEqual(['No data'])
  })
})

describe('bars', () => {
  it('always start at zero', () => {
    const c = show(BarChart, { labels: ['a', 'b'], datasets: [{ label: 'x', data: [980, 1000] }] })
    expect(c.texts('.cw-axis text')).toContain('0')
  })

  it('keep a tiny value visible and do not draw a zero', () => {
    const c = show(BarChart, { labels: ['a', 'b', 'c'], datasets: [{ label: 'x', data: [1_000_000, 1, 0] }] })
    const bars = c.all('.cw-bar').map((b) => box(b.getAttribute('d')!))
    expect(bars).toHaveLength(2)
    expect(bars[1]!.bottom - bars[1]!.top).toBeCloseTo(1)
  })

  it('stack on top of each other', () => {
    const c = show(BarChart, { labels: ['a'], datasets: [{ label: 'x', data: [30] }, { label: 'y', data: [70] }], stacked: true })
    expect(c.texts('.cw-axis text')).toContain('100')
  })

  it('leave a gap of two pixels between stacked parts, in every direction', () => {
    for (const sign of [1, -1]) {
      for (const horizontal of [false, true]) {
        const c = show(BarChart, { labels: ['a'], datasets: [{ label: 'x', data: [30 * sign] }, { label: 'y', data: [70 * sign] }], stacked: true, horizontal })
        const [inner, outer] = c.all('.cw-bar').map((b) => box(b.getAttribute('d')!))
        const gap = horizontal
          ? sign > 0 ? outer!.left - inner!.right : inner!.left - outer!.right
          : sign > 0 ? inner!.top - outer!.bottom : outer!.top - inner!.bottom
        expect(gap).toBeCloseTo(2, 1)
      }
    }
  })
})

describe('movement', () => {
  function clock() {
    let next: ((time: number) => void) | undefined
    vi.stubGlobal('requestAnimationFrame', (f: (time: number) => void) => ((next = f), 1))
    vi.stubGlobal('cancelAnimationFrame', () => (next = undefined))
    allowMotion(true)
    return { async at(time: number) { const f = next; next = undefined; f?.(time); await nextTick() }, waiting: () => next !== undefined }
  }
  const mounted = (data: number[]) => {
    const values = ref(data)
    const c = show({ render: () => h(LineChart, { labels: ['a', 'b'], yMin: 0, yMax: 100, smooth: false, height: 134, datasets: [{ label: 'x', data: values.value }] }) }, {})
    // The plot is 100 pixels high and starts at 8, so a value v lies at 108 - v.
    const now = () => heights(c.all('.cw-line')[0]!.getAttribute('d')!).map((y) => Math.round(108 - y))
    return { values, now }
  }

  it('starts from the picture on screen, also when new data arrives on the way', async () => {
    const time = clock()
    const { values, now } = mounted([0, 0])
    values.value = [100, 0]
    await nextTick()
    expect(now()).toEqual([0, 0])
    await time.at(1000)
    await time.at(1100)
    const half = now()[0]!
    expect(half).toBeGreaterThan(20)
    expect(half).toBeLessThan(95)
    values.value = [0, 0]
    await nextTick()
    expect(now()[0]).toBe(half)
    await time.at(2000)
    await time.at(9000)
    expect(now()).toEqual([0, 0])
    expect(time.waiting()).toBe(false)
  })

  it('puts new points directly in their place', async () => {
    clock()
    const { values, now } = mounted([10, 20])
    values.value = [10, 20, 70]
    await nextTick()
    expect(now()).toEqual([10, 20, 70])
  })

  it('does not happen when the system asks for less motion, and stops with the chart', async () => {
    const time = clock()
    allowMotion(false)
    const still = mounted([0, 0])
    still.values.value = [100, 100]
    await nextTick()
    expect(still.now()).toEqual([100, 100])
    allowMotion(true)
    still.values.value = [0, 0]
    await nextTick()
    expect(time.waiting()).toBe(true)
    close()
    expect(time.waiting()).toBe(false)
  })
})

describe('doughnut and pie', () => {
  it('shows small parts as one, but lists each in the table', async () => {
    const c = show(DoughnutChart, { labels: ['a', 'b', 'c', 'd'], data: [70, 20, 6, 4], maxSlices: 3 })
    expect(c.texts('.cw-legend li')).toEqual(['a 70%', 'b 20%', 'Other 10%'])
    await c.click('Show as table')
    expect(c.table().slice(1)).toEqual([['a', '70', '70%'], ['b', '20', '20%'], ['c', '6', '6%'], ['d', '4', '4%']])
  })

  it('keeps the colour of a part when others disappear', () => {
    const colours = (data: number[]) => show(PieChart, { labels: ['a', 'b', 'c'], data }).all('.cw-slice').map((p) => p.style.fill)
    expect(colours([1, 1, 1])).toEqual([1, 2, 3].map((i) => `var(--cw-series-${i})`))
    expect(colours([1, 0, 1])).toEqual([1, 3].map((i) => `var(--cw-series-${i})`))
  })

  it('never gives two parts the same palette colour', () => {
    const data = Array.from({ length: 20 }, (_, i) => (i % 5 === 0 || i > 15 ? 50 + i : 1))
    const c = show(DoughnutChart, { labels: [], data })
    const fills = c.all('.cw-slice').map((p) => p.style.fill)
    expect(fills).toHaveLength(8)
    expect(new Set(fills).size).toBe(8)
  })

  it('says which values it cannot draw', () => {
    const c = show(PieChart, { labels: ['Sales', 'Refunds'], data: [10, -3] })
    expect(c.texts('.cw-note')).toEqual(['Not drawn because negative: Refunds'])
  })

  it('has a hole only as a doughnut, with room for a text', () => {
    const slots = { center: ({ text }: { text: string }) => text }
    expect(show(DoughnutChart, { labels: ['a'], data: [1500] }, {}, slots).texts('.cw-center')).toEqual(['1,500'])
    expect(show(PieChart, { labels: ['a', 'b'], data: [1, 1] }).all('.cw-slice')[0]!.getAttribute('d')).toMatch(/L0,0Z$/)
  })
})

describe('heatmap', () => {
  const strength = (props: object) => show(HeatmapChart, { xLabels: [], yLabels: [], ...props }).all('.cw-cell').map((c) => [c.style.fill, Number(c.style.fillOpacity)] as [string, number])

  it('separates "nothing measured" from "the lowest value"', () => {
    const c = show(HeatmapChart, { data: [[0, null, 10]], xLabels: [], yLabels: [] })
    expect(c.all('.cw-cell').map((e) => e.classList.contains('cw-none'))).toEqual([false, true, false])
  })

  it('uses the same strength for the same distance from the midpoint', () => {
    const [cold, zero, warm] = strength({ data: [[-5, 0, 5]], colorScheme: 'blue-red' })
    expect(cold![1]).toBe(warm![1])
    expect(cold![0]).not.toBe(warm![0])
    expect(zero![1]).toBeLessThan(0.1)
    const [small, , large] = strength({ data: [[-5, 0, 50]], colorScheme: 'blue-red' })
    expect(small![1]).toBeLessThan(large![1] / 5)
  })

  it('stops at a fixed range, so that one outlier does not wash out the rest', () => {
    const [low, mid, outlier] = strength({ data: [[0, 10, 9999]], min: 0, max: 10 })
    expect(mid![1]).toBe(1)
    expect(outlier![1]).toBe(1)
    expect(low![1]).toBeLessThan(0.1)
  })

  it('accepts rows of different length', async () => {
    const c = show(HeatmapChart, { data: [[1], [1, 2, 3]], xLabels: ['a'], yLabels: ['x'] })
    await c.click('Show as table')
    expect(c.table()).toEqual([['Category', 'a', '#2', '#3'], ['x', '1', '–', '–'], ['#2', '1', '2', '3']])
  })
})

describe('figures', () => {
  const kpi = (props: object, options?: ChartOptions) => show(KpiCard, { title: 'T', value: 1, ...props }, options)

  it('formats numbers, money and percent', () => {
    expect(kpi({ value: 125430, format: 'currency', currency: 'USD' }).texts('.cw-kpi-value')).toEqual(['$125,430'])
    expect(kpi({ value: 9.5, format: 'currency', currency: 'USD' }).texts('.cw-kpi-value')).toEqual(['$9.50'])
    expect(kpi({ value: 12.5, format: 'percent' }).texts('.cw-kpi-value')).toEqual(['12.5%'])
    expect(kpi({ value: null }).texts('.cw-kpi-value')).toEqual(['–'])
    expect(kpi({ value: NaN }).texts('.cw-kpi-value')).toEqual(['–'])
  })

  it('does not crash on a currency that does not exist', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(kpi({ value: 5, format: 'currency', currency: 'Baht' }).texts('.cw-kpi-value')).toEqual(['5'])
    expect(kpi({ value: 5, format: 'currency' }).texts('.cw-kpi-value')).toEqual(['5'])
    expect(warn).toHaveBeenCalled()
  })

  it('judges a change after rounding it, and by what is good for this figure', () => {
    const change = (props: object) => {
      const span = kpi(props).all('.cw-kpi-change span')[0]!
      return [span.className, span.textContent!.trim()]
    }
    expect(change({ change: 12.5 })).toEqual(['cw-good', '▲ +12.5%'])
    expect(change({ change: -3 })).toEqual(['cw-bad', '▼ -3%'])
    expect(change({ change: -3, better: 'down' })).toEqual(['cw-good', '▼ -3%'])
    expect(change({ change: -0.04 })).toEqual(['cw-flat', '0%'])
    expect(kpi({ change: Infinity }).all('.cw-kpi-change')).toHaveLength(0)
  })

  it('shows a gauge that is over its maximum as full, with the real number', () => {
    const bands = [{ upTo: 100, status: 'critical', label: 'Full' }, { upTo: 70, status: 'good', label: 'Fine' }]
    const g = show(GaugeWidget, { title: 'Disk', value: 130, bands })
    const meter = g.all('[role=meter]')[0]!
    expect(meter.getAttribute('aria-valuenow')).toBe('100')
    expect(meter.getAttribute('aria-valuetext')).toBe('130%, Full')
    expect(g.all('.cw-track')[0]!.getAttribute('d')).toBe(g.all('.cw-fill-critical')[0]!.getAttribute('d'))
    expect(show(GaugeWidget, { title: 'Disk', value: 70, bands }).texts('.cw-gauge-band')).toEqual(['Fine'])
  })

  it('describes a sparkline in words, or hides it', () => {
    const s = show(SparklineChart, { data: [3, null, 1, 7], label: 'Orders' })
    expect(s.all('svg')[0]!.getAttribute('aria-label')).toBe('Orders: From 3 to 7, lowest 1, highest 7')
    expect(show(SparklineChart, { data: [3] }).all('svg')[0]!.getAttribute('aria-hidden')).toBe('true')
    expect(show(SparklineChart, { data: [] }).root.innerHTML).not.toMatch(/NaN|undefined/)
  })
})

it('follows a language switch', async () => {
  const language = ref('en')
  const c = show(DoughnutChart, { labels: ['a'], data: [1234.5] }, {
    locale: () => (language.value === 'th' ? 'de-DE' : 'en-US'),
    messages: () => (language.value === 'th' ? thai : {}),
  })
  await c.click('Show as table')
  expect(c.table()[1]).toEqual(['a', '1,234.5', '100%'])
  language.value = 'th'
  await nextTick()
  expect(c.table()[0]).toEqual(['หมวดหมู่', 'ค่า', 'สัดส่วน'])
  expect(c.table()[1]![1]).toBe('1.234,5')
})
