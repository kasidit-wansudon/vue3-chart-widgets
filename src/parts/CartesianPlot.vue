<script setup lang="ts">
/** Axes, grid, legend, tooltip and table of LineChart and BarChart. The marks come through the slot. */
import { computed, ref, useId } from 'vue'
import { decimalsOf, type Scale } from '../math/scale'
import { useOptions } from '../options'
import { useBox } from '../useBox'
import type { Series, SeriesProps } from '../useSeries'
import { axisLabels } from './axisLabels'
import ChartFigure, { type Table, type Tip } from './ChartFigure.vue'
import ChartLegend from './ChartLegend.vue'

export interface Frame {
  left: number
  top: number
  width: number
  height: number
  /** Pixels between two labels. */
  slot: number
  /** Pixel of label number i on its axis. */
  along(i: number): number
  /** Pixel of a value position (0..1) on the value axis. */
  across(part: number): number
}

const props = defineProps<{
  source: SeriesProps
  labels: string[]
  series: Series[]
  visible: Series[]
  scale: Scale
  /** Bars stand in the middle of a band; line points start at the edge. */
  band?: boolean
  horizontal?: boolean
  /** Cut off what lies outside a range the caller has fixed. */
  clip?: boolean
}>()
defineEmits<{ toggle: [key: string] }>()
defineSlots<{ default(props: { frame: Frame; active: number | null }): unknown }>()

const { messages, exact, axis } = useOptions()
const box = useBox()
const clipId = useId()
const active = ref<number | null>(null)

const count = computed(() => props.labels.length)
const height = computed(() => Math.max(60, Number(props.source.height) || 300))
const empty = computed(() => !props.series.some((s) => s.values.some((v) => v !== null)))

const ticks = computed(() => {
  const { ticks, step, min, max } = props.scale
  const largest = Math.max(Math.abs(min), Math.abs(max))
  const text = props.source.axisFormat ?? ((v: number) => axis(v, decimalsOf(step), largest))
  return ticks.map((value) => ({ part: props.scale.at(value), text: text(value) }))
})

const frame = computed<Frame>(() => {
  const width = box.width.value
  const widest = (texts: string[]) => texts.reduce((most, t) => Math.max(most, box.textWidth(t)), 0)
  const side = props.horizontal ? Math.min(widest(props.labels), width * 0.35) : widest(ticks.value.map((t) => t.text))
  const left = Math.ceil(side) + 10
  // A line ends at the edge, and half of the last label stands beyond it.
  const right = props.horizontal ? 16 : props.band ? 8 : Math.min(48, box.textWidth(props.labels.at(-1) ?? '') / 2 + 4)
  const top = 8
  const w = Math.max(10, width - left - right)
  const h = height.value - top - 26
  const n = count.value
  const length = props.horizontal ? h : w
  const slot = props.band ? length / n : n > 1 ? length / (n - 1) : length
  const start = (props.horizontal ? top : left) + (props.band ? slot / 2 : n > 1 ? 0 : length / 2)
  return {
    left, top, width: w, height: h, slot,
    along: (i) => start + i * slot,
    across: (part) => (props.horizontal ? left + w * part : top + h * (1 - part)),
  }
})

const categories = computed(() => {
  const f = frame.value
  if (!props.horizontal) return axisLabels(props.labels, f.along, f.slot, box)
  const every = Math.max(1, Math.ceil(15 / f.slot))
  return props.labels
    .map((label, i) => ({ i, at: f.along(i), text: box.fit(label, f.left - 10) }))
    .filter(({ i }) => i % every === 0)
})

function format(series: Series, index: number): string {
  const value = series.values[index]
  if (value == null) return '–'
  return props.source.tooltipFormat?.(value, { series: series.label, label: props.labels[index]!, index }) ?? exact(value)
}

const tip = computed<Tip | null>(() => {
  const i = active.value
  if (i === null || i >= count.value) return null
  const f = frame.value
  return {
    x: props.horizontal ? f.left + f.width / 2 : f.along(i),
    y: props.horizontal ? f.along(i) : f.top,
    title: props.labels[i]!,
    rows: props.visible.map((s) => ({ key: s.key, color: s.color, label: s.label, value: format(s, i) })),
  }
})

// Hidden series stay in the table: the legend is a way to look at the picture, not a filter of the data.
const table = (): Table => ({
  head: [messages.value.category, ...props.series.map((s) => s.label)],
  rows: props.labels.map((label, i) => [label, ...props.series.map((s) => format(s, i))]),
})

function point(event: PointerEvent) {
  const area = (event.currentTarget as Element).getBoundingClientRect()
  const f = frame.value
  const at = props.horizontal ? event.clientY - area.top : event.clientX - area.left
  const i = Math.round((at - f.along(0)) / f.slot)
  active.value = Math.min(count.value - 1, Math.max(0, i))
}
// Lifting a finger also "leaves". The value then stays until the chart loses the focus.
const leave = (event: PointerEvent) => event.pointerType !== 'touch' && (active.value = null)
</script>

<template>
  <ChartFigure
    v-model:active="active"
    :box="box"
    :title="source.title"
    :fallback-name="series.length === 1 ? series[0]!.label : undefined"
    :height="height"
    :count="count"
    :empty="empty"
    :tip="tip"
    :table="table"
  >
    <template v-if="source.showLegend && series.length > 1 && !empty" #legend>
      <ChartLegend
        :items="series.map((s) => ({ ...s, on: visible.includes(s) }))"
        :line="!band"
        @toggle="$emit('toggle', $event)"
      />
    </template>
    <svg :width="box.width.value" :height="height" aria-hidden="true" @pointermove="point" @pointerdown="point" @pointerleave="leave">
      <!-- Without a fill an empty spot of the plot would not notice the pointer. -->
      <rect :width="box.width.value" :height="height" fill="transparent" />
      <g class="cw-axis">
        <template v-for="t in ticks" :key="t.part">
          <template v-if="horizontal">
            <line v-if="source.showGrid" :x1="frame.across(t.part)" :x2="frame.across(t.part)" :y1="frame.top" :y2="frame.top + frame.height" />
            <text :x="frame.across(t.part)" :y="height - 8" text-anchor="middle">{{ t.text }}</text>
          </template>
          <template v-else>
            <line v-if="source.showGrid" :x1="frame.left" :x2="frame.left + frame.width" :y1="frame.across(t.part)" :y2="frame.across(t.part)" />
            <text :x="frame.left - 8" :y="frame.across(t.part)" dy="0.35em" text-anchor="end">{{ t.text }}</text>
          </template>
        </template>
        <text
          v-for="l in categories"
          :key="l.i"
          class="cw-label"
          :x="horizontal ? frame.left - 8 : l.at"
          :y="horizontal ? l.at : height - 6"
          :dy="horizontal ? '0.35em' : undefined"
          :text-anchor="horizontal ? 'end' : 'middle'"
        >{{ l.text }}</text>
      </g>
      <clipPath v-if="clip" :id="clipId">
        <rect :x="0" :y="frame.top - 1" :width="box.width.value" :height="frame.height + 2" />
      </clipPath>
      <g :clip-path="clip ? `url(#${clipId})` : undefined">
        <slot :frame="frame" :active="active" />
      </g>
    </svg>
  </ChartFigure>
</template>
