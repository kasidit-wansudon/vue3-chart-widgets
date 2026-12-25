<script setup lang="ts">
import { computed, ref } from 'vue'
import { extent, finite } from '../math/scale'
import { useOptions } from '../options'
import { axisLabels } from '../parts/axisLabels'
import ChartFigure, { type Table, type Tip } from '../parts/ChartFigure.vue'
import { useBox } from '../useBox'

const props = withDefaults(
  defineProps<{
    /** One array per row, from top to bottom. */
    data: readonly (readonly (number | null)[])[]
    xLabels: readonly string[]
    yLabels: readonly string[]
    /** `blue`, `orange`, `green`, `violet`, `red`, any CSS colour, or `blue-red` for values around a midpoint. */
    colorScheme?: string
    /** Only for `blue-red`: the value without colour. */
    midpoint?: number
    /** Values that get the lightest and the darkest colour. Fix them when one outlier washes out the rest. */
    min?: number
    max?: number
    title?: string
    /** Default: 26 pixels per row. */
    height?: number | string
    tooltipFormat?: (value: number, context: { series: string; label: string; index: number }) => string
  }>(),
  { colorScheme: 'blue', midpoint: 0 },
)

const named: Record<string, string> = {
  blue: 'var(--cw-series-1)', orange: 'var(--cw-series-2)', green: 'var(--cw-series-6)', violet: 'var(--cw-series-7)', red: 'var(--cw-series-8)',
}

const { messages, exact } = useOptions()
const box = useBox()
const active = ref<number | null>(null)

const rows = computed(() => Math.max(props.yLabels.length, props.data.length))
const cols = computed(() => props.data.reduce((most, row) => Math.max(most, row.length), props.xLabels.length))
const xName = (i: number) => props.xLabels[i] ?? `#${i + 1}`
const yName = (i: number) => props.yLabels[i] ?? `#${i + 1}`
const names = computed(() => ({ x: Array.from({ length: cols.value }, (_, i) => xName(i)), y: Array.from({ length: rows.value }, (_, i) => yName(i)) }))
const valueAt = (row: number, col: number) => finite(props.data[row]?.[col])

const range = computed(() => extent(props.data.flat()))
const domain = computed<[number, number]>(() => {
  const [lo, hi] = range.value ?? [0, 1]
  if (props.colorScheme === 'blue-red') {
    // The same distance on both sides, or equal colours would stand for unequal differences.
    const reach = Math.max(props.midpoint - (props.min ?? lo), (props.max ?? hi) - props.midpoint) || 1
    return [props.midpoint - reach, props.midpoint + reach]
  }
  // One fixed end may lie beyond all values. The other one then moves there, too.
  const low = props.min ?? Math.min(lo, props.max ?? lo)
  return [low, props.max ?? Math.max(hi, low)]
})

function paint(value: number): { fill: string; fillOpacity: number } {
  const [lo, hi] = domain.value
  const part = hi > lo ? Math.min(1, Math.max(0, (value - lo) / (hi - lo))) : value < lo ? 0 : 1
  if (props.colorScheme === 'blue-red') {
    const side = part * 2 - 1
    return { fill: named[side < 0 ? 'blue' : 'red']!, fillOpacity: Math.round((0.06 + 0.94 * Math.abs(side)) * 1000) / 1000 }
  }
  return { fill: named[props.colorScheme] ?? props.colorScheme, fillOpacity: Math.round((0.08 + 0.92 * part) * 1000) / 1000 }
}

const height = computed(() => Math.max(60, Number(props.height) || rows.value * 26 + 26))
const grid = computed(() => {
  const widest = names.value.y.reduce((most, name) => Math.max(most, box.textWidth(name)), 0)
  const left = Math.ceil(Math.min(widest, box.width.value * 0.3)) + 10
  const w = (box.width.value - left) / Math.max(1, cols.value)
  const h = (height.value - 26) / Math.max(1, rows.value)
  return { left, w, h, gap: Math.min(2, w * 0.2, h * 0.2) }
})
const cells = computed(() => {
  const { left, w, h, gap } = grid.value
  return Array.from({ length: rows.value * cols.value }, (_, i) => {
    const row = Math.floor(i / cols.value)
    const col = i % cols.value
    const value = valueAt(row, col)
    return { i, x: left + col * w, y: row * h, w: w - gap, h: h - gap, style: value === null ? undefined : paint(value) }
  })
})
const xAxis = computed(() => axisLabels(names.value.x, (i) => grid.value.left + (i + 0.5) * grid.value.w, grid.value.w, box))
const yAxis = computed(() => {
  const every = Math.ceil(13 / grid.value.h)
  return names.value.y.map((name, i) => ({ i, text: box.fit(name, grid.value.left - 10) })).filter(({ i }) => i % every === 0)
})

function text(row: number, col: number): string {
  const value = valueAt(row, col)
  if (value === null) return '–'
  return props.tooltipFormat?.(value, { series: yName(row), label: xName(col), index: col }) ?? exact(value)
}
const tip = computed<Tip | null>(() => {
  if (active.value === null) return null
  const row = Math.floor(active.value / cols.value)
  const col = active.value % cols.value
  const { left, w, h } = grid.value
  const value = valueAt(row, col)
  return {
    x: left + (col + 0.5) * w,
    y: (row + 0.5) * h,
    title: `${yName(row)}, ${xName(col)}`,
    rows: [{ key: 'cell', color: value === null ? 'transparent' : paint(value).fill, label: '', value: text(row, col) }],
  }
})
const table = (): Table => ({
  head: [messages.value.category, ...names.value.x],
  rows: names.value.y.map((name, row) => [name, ...names.value.x.map((_, col) => text(row, col))]),
})

function point(event: PointerEvent) {
  const area = (event.currentTarget as Element).getBoundingClientRect()
  const col = Math.floor((event.clientX - area.left - grid.value.left) / grid.value.w)
  const row = Math.floor((event.clientY - area.top) / grid.value.h)
  const hit = col >= 0 && col < cols.value && row >= 0 && row < rows.value
  active.value = hit ? row * cols.value + col : null
}
const steps = computed(() => Array.from({ length: 5 }, (_, i) => paint(domain.value[0] + ((domain.value[1] - domain.value[0]) * i) / 4)))
</script>

<template>
  <ChartFigure
    v-model:active="active"
    :box="box"
    :title="title"
    :height="height"
    :count="rows * cols"
    :columns="cols"
    :empty="!range"
    :tip="tip"
    :table="table"
  >
    <template #legend>
      <p v-if="range" class="cw-ramp">
        {{ exact(domain[0]) }}
        <i v-for="(s, i) in steps" :key="i" :style="{ background: s.fill, opacity: s.fillOpacity }" />
        {{ exact(domain[1]) }}
      </p>
    </template>
    <svg
      :width="box.width.value"
      :height="height"
      aria-hidden="true"
      @pointermove="point"
      @pointerdown="point"
      @pointerleave="$event.pointerType !== 'touch' && (active = null)"
    >
      <rect :width="box.width.value" :height="height" fill="transparent" />
      <rect
        v-for="c in cells"
        :key="c.i"
        :class="['cw-cell', { 'cw-none': !c.style, 'cw-on': c.i === active }]"
        :x="c.x"
        :y="c.y"
        :width="c.w"
        :height="c.h"
        :rx="Math.min(3, c.w / 4)"
        :style="c.style"
      />
      <g class="cw-axis">
        <text v-for="l in xAxis" :key="l.i" class="cw-label" :x="l.at" :y="height - 8" text-anchor="middle">{{ l.text }}</text>
        <text v-for="l in yAxis" :key="l.i" class="cw-label" :x="grid.left - 8" :y="(l.i + 0.5) * grid.h - 1" dy="0.35em" text-anchor="end">{{ l.text }}</text>
      </g>
    </svg>
  </ChartFigure>
</template>
