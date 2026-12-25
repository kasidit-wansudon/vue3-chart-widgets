<script setup lang="ts">
import { computed } from 'vue'
import { areaPath, linePath, thin, type Point } from '../math/curve'
import { linearScale } from '../math/scale'
import CartesianPlot, { type Frame } from '../parts/CartesianPlot.vue'
import { useSeries, type Series, type SeriesProps } from '../useSeries'
import { useTween, type Positions } from '../useTween'

const props = withDefaults(
  defineProps<SeriesProps & {
    /** Curves that never pass the values they connect. */
    smooth?: boolean
    /** Holds each value until the next one, for prices or stock levels. */
    stepped?: boolean
    /** Fills the area down to zero; the axis then includes zero. */
    fill?: boolean
    yMin?: number
    yMax?: number
  }>(),
  { height: 300, smooth: true, showGrid: true, showLegend: true },
)

const { labels, series, visible, toggle } = useSeries(props)

const scale = computed(() =>
  linearScale(visible.value.flatMap((s) => s.values), {
    min: props.yMin,
    max: props.yMax,
    zero: props.fill,
    count: Math.max(2, Math.round((Number(props.height) || 300) / 55)),
  }),
)
const shape = computed(() => (props.stepped ? 'stepped' : props.smooth ? 'smooth' : 'straight'))
const baseline = computed(() => Math.min(1, Math.max(0, scale.value.at(0))))

const shown = useTween(() => {
  const at: Positions = new Map()
  for (const s of visible.value) s.values.forEach((v, i) => v !== null && at.set(`${s.key}|${i}`, scale.value.at(v)))
  return at
})

function points(s: Series, frame: Frame): (Point | null)[] {
  return thin(s.values, Math.max(1, Math.round(frame.width))).map((i) => {
    const v = s.values[i]
    return v == null ? null : { x: frame.along(i), y: frame.across(shown.value.get(`${s.key}|${i}`) ?? scale.value.at(v)) }
  })
}
const inside = (v: number | null | undefined): v is number => v != null && v >= scale.value.min && v <= scale.value.max
</script>

<template>
  <CartesianPlot
    v-slot="{ frame, active }"
    :source="props"
    :labels="labels"
    :series="series"
    :visible="visible"
    :scale="scale"
    :clip="yMin !== undefined || yMax !== undefined"
    @toggle="toggle"
  >
    <line v-if="active !== null" class="cw-cross" :x1="frame.along(active)" :x2="frame.along(active)" :y1="frame.top" :y2="frame.top + frame.height" />
    <template v-for="s in visible" :key="s.key">
      <path v-if="fill" class="cw-area" :d="areaPath(points(s, frame), frame.across(baseline), shape)" :style="{ fill: s.color }" />
      <path class="cw-line" :d="linePath(points(s, frame), shape)" :style="{ stroke: s.color }" />
      <circle
        v-if="active !== null && inside(s.values[active])"
        class="cw-dot"
        :cx="frame.along(active)"
        :cy="frame.across(scale.at(s.values[active]!))"
        r="5"
        :style="{ fill: s.color }"
      />
    </template>
  </CartesianPlot>
</template>
