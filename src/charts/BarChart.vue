<script setup lang="ts">
import { computed } from 'vue'
import { barPath } from '../math/curve'
import { stack } from '../math/parts'
import { linearScale } from '../math/scale'
import CartesianPlot, { type Frame } from '../parts/CartesianPlot.vue'
import { useSeries, type SeriesProps } from '../useSeries'
import { useTween, type Positions } from '../useTween'

const props = withDefaults(
  defineProps<SeriesProps & {
    stacked?: boolean
    /** Labels on the left; the better choice for long names. */
    horizontal?: boolean
  }>(),
  { height: 300, showGrid: true, showLegend: true },
)

const { labels, series, visible, toggle } = useSeries(props)

/** From and to of every bar, in values. */
const segments = computed(() => {
  const values = visible.value.map((s) => s.values)
  return props.stacked ? stack(values) : values.map((row) => row.map((v): [number, number] | null => (v === null ? null : [0, v])))
})
const scale = computed(() =>
  linearScale(segments.value.flatMap((row) => row.map((s) => s?.[1])), {
    zero: true,
    count: props.horizontal ? 5 : Math.max(2, Math.round((Number(props.height) || 300) / 55)),
  }),
)
const shown = useTween(() => {
  const at: Positions = new Map()
  segments.value.forEach((row, k) =>
    row.forEach((segment, i) => {
      if (!segment) return
      const key = `${visible.value[k]!.key}|${i}`
      at.set(`${key}|from`, scale.value.at(segment[0]))
      at.set(`${key}|to`, scale.value.at(segment[1]))
    }),
  )
  return at
})

/** The outermost segment of each stack gets the round end. */
const outermost = computed(() => {
  const ends = labels.value.map(() => ({ up: -1, down: -1 }))
  segments.value.forEach((row, k) => row.forEach((s, i) => s && s[0] !== s[1] && (ends[i]![s[1] < 0 ? 'down' : 'up'] = k)))
  return ends
})

function bars(frame: Frame) {
  const sets = visible.value
  const side = props.stacked ? 1 : Math.max(1, sets.length)
  const thick = Math.max(1, Math.min(24, (frame.slot * 0.72) / side))
  const gap = thick > 4 ? 2 : 0
  return sets.flatMap((s, k) =>
    segments.value[k]!.flatMap((segment, i) => {
      if (!segment || segment[0] === segment[1]) return []
      const key = `${s.key}|${i}`
      const a = frame.across(shown.value.get(`${key}|from`) ?? scale.value.at(segment[0]))
      const b = frame.across(shown.value.get(`${key}|to`) ?? scale.value.at(segment[1]))
      const negative = segment[1] < 0
      const last = !props.stacked || outermost.value[i]![negative ? 'down' : 'up'] === k
      let low = Math.min(a, b)
      let length = Math.abs(b - a)
      // The space between two segments is taken from the inner one, and only when it can spare it.
      if (!last && length > 4) {
        length -= 2
        if (props.horizontal === negative) low += 2
      }
      // A small value next to a large one is still a value: at least one pixel.
      if (length < 1) {
        if (props.horizontal === negative) low += length - 1
        length = 1
      }
      const center = frame.along(i) + (props.stacked ? 0 : (k - (side - 1) / 2) * thick)
      const width = Math.max(1, thick - (props.stacked ? 0 : gap))
      const d = props.horizontal
        ? barPath(low, center - width / 2, length, width, last ? (negative ? 'left' : 'right') : null)
        : barPath(center - width / 2, low, width, length, last ? (negative ? 'down' : 'up') : null)
      return [{ key, d, color: s.color }]
    }),
  )
}
</script>

<template>
  <CartesianPlot
    v-slot="{ frame, active }"
    :source="props"
    :labels="labels"
    :series="series"
    :visible="visible"
    :scale="scale"
    :horizontal="horizontal"
    band
    @toggle="toggle"
  >
    <rect
      v-if="active !== null"
      class="cw-band"
      :x="horizontal ? frame.left : frame.along(active) - frame.slot / 2"
      :y="horizontal ? frame.along(active) - frame.slot / 2 : frame.top"
      :width="horizontal ? frame.width : frame.slot"
      :height="horizontal ? frame.slot : frame.height"
    />
    <path v-for="bar in bars(frame)" :key="bar.key" class="cw-bar" :d="bar.d" :style="{ fill: bar.color }" />
    <line
      class="cw-zero"
      :x1="horizontal ? frame.across(scale.at(0)) : frame.left"
      :x2="horizontal ? frame.across(scale.at(0)) : frame.left + frame.width"
      :y1="horizontal ? frame.top : frame.across(scale.at(0))"
      :y2="horizontal ? frame.top + frame.height : frame.across(scale.at(0))"
    />
  </CartesianPlot>
</template>
