import { computed, ref } from 'vue'
import { finite } from './math/scale'

export interface Dataset {
  label: string
  /** One value per label. `null` is a gap; NaN and Infinity are treated the same. */
  data: readonly (number | null)[]
  /** Any CSS colour. Without one the series takes the next colour of the palette. */
  color?: string
}

/** Props that LineChart and BarChart have in common. */
export interface SeriesProps {
  labels: readonly string[]
  datasets: readonly Dataset[]
  /** Caption above the chart and its name for a screen reader. */
  title?: string
  height?: number | string
  showGrid?: boolean
  showLegend?: boolean
  /** Text of one value in the tooltip, the table and for a screen reader. */
  tooltipFormat?: (value: number, context: { series: string; label: string; index: number }) => string
  /** Text of the axis labels. */
  axisFormat?: (value: number) => string
}

export interface Series {
  key: string
  label: string
  color: string
  values: (number | null)[]
}

export const PALETTE = 8
export const paletteColor = (i: number) => `var(--cw-series-${(i % PALETTE) + 1})`

export function useSeries(props: SeriesProps) {
  // Longer data than labels is a mistake in the data, but dropping values silently would be a worse one.
  const count = computed(() => props.datasets.reduce((most, d) => Math.max(most, d.data.length), props.labels.length))
  const labels = computed(() => Array.from({ length: count.value }, (_, i) => props.labels[i] ?? `#${i + 1}`))

  const series = computed<Series[]>(() => {
    const seen = new Map<string, number>()
    return props.datasets.map((d, i) => {
      const nth = seen.get(d.label) ?? 0
      seen.set(d.label, nth + 1)
      return {
        key: `${nth}|${d.label}`,
        label: d.label,
        color: d.color || paletteColor(i),
        values: Array.from({ length: count.value }, (_, k) => finite(d.data[k])),
      }
    })
  })

  // By name, not by position: a hidden series stays hidden when the others are reordered.
  const hidden = ref(new Set<string>())
  // Never none. That would leave an empty box, and a single series has no legend to bring it back.
  const visible = computed(() => {
    const on = series.value.filter((s) => !hidden.value.has(s.key))
    return on.length ? on : series.value
  })

  function toggle(key: string) {
    const on = new Set(visible.value.map((s) => s.key))
    if (!on.delete(key)) on.add(key)
    const next = new Set(hidden.value)
    for (const s of series.value) on.has(s.key) ? next.delete(s.key) : next.add(s.key)
    hidden.value = next
  }

  return { labels, series, visible, toggle }
}
