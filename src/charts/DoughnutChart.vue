<script setup lang="ts">
import { computed, ref } from 'vue'
import { arcPath, percentages, shares, type Slice } from '../math/parts'
import { finite } from '../math/scale'
import { useOptions } from '../options'
import ChartFigure, { type Table, type Tip } from '../parts/ChartFigure.vue'
import { useBox } from '../useBox'
import { PALETTE, paletteColor } from '../useSeries'
import { useTween, type Positions } from '../useTween'

const props = withDefaults(
  defineProps<{
    labels: readonly string[]
    data: readonly (number | null)[]
    /** CSS colours by position; what is missing comes from the palette. */
    colors?: readonly string[]
    title?: string
    height?: number | string
    /** Size of the hole as a part of the radius; 0 is a pie. */
    cutout?: number
    /** With more parts than this the smallest ones become "Other". The table still lists each of them. */
    maxSlices?: number
    showLegend?: boolean
    tooltipFormat?: (value: number, context: { series: string; label: string; index: number }) => string
  }>(),
  { height: 260, cutout: 0.62, maxSlices: 8, showLegend: true },
)
defineSlots<{ center?(props: { total: number; text: string }): unknown }>()

const { messages, exact, figure } = useOptions()
const box = useBox()
const active = ref<number | null>(null)

const height = computed(() => Math.max(80, Number(props.height) || 260))
const parts = computed(() => shares(props.data, props.maxSlices))
const slices = computed(() => {
  const all = parts.value.slices
  const own = (s: Slice) => (s.members.length > 1 ? -1 : s.members[0]!)
  const taken = new Set(all.map(own).filter((i) => i < PALETTE))
  return all.map((s) => {
    const i = own(s)
    const label = i < 0 ? messages.value.other : (props.labels[i] ?? `#${i + 1}`)
    // A part keeps its colour while others come and go; only position 9 and above take what is left over.
    let slot = i
    if (i >= PALETTE) {
      slot = 0
      while (taken.has(slot)) slot++
      taken.add(slot)
    }
    const color = i < 0 ? 'var(--cw-rest)' : props.colors?.[i] || paletteColor(slot)
    return { ...s, key: i < 0 ? 'other' : String(i), label, color }
  })
})

const shown = useTween(() => {
  const at: Positions = new Map()
  for (const s of slices.value) at.set(`${s.key}|from`, s.start).set(`${s.key}|to`, s.end)
  return at
})

const radius = computed(() => Math.min(height.value, box.width.value) / 2 - 6)
const drawn = computed(() =>
  slices.value.map((s, i) => {
    const grow = i === active.value ? 4 : 0
    const from = shown.value.get(`${s.key}|from`) ?? s.start
    const to = shown.value.get(`${s.key}|to`) ?? s.end
    const hole = Math.min(0.95, Math.max(0, props.cutout)) * radius.value
    return { key: s.key, color: s.color, d: arcPath(0, hole, radius.value + grow, from, to) }
  }),
)

const text = (value: number, label: string, index: number) =>
  props.tooltipFormat?.(value, { series: props.title ?? '', label, index }) ?? exact(value)
const percent = (value: number) => figure(value, 'percent')

const tip = computed<Tip | null>(() => {
  const s = active.value === null ? undefined : slices.value[active.value]
  if (!s) return null
  const angle = (s.start + s.end) * Math.PI
  const reach = radius.value * 0.8
  return {
    x: box.width.value / 2 + reach * Math.sin(angle),
    y: height.value / 2 - reach * Math.cos(angle),
    title: s.label,
    rows: [{ key: s.key, color: s.color, label: percent(s.percent), value: text(s.value, s.label, s.members[0]!) }],
  }
})

const names = (indexes: number[]) => indexes.map((i) => props.labels[i] ?? `#${i + 1}`).join(', ')

function table(): Table {
  const share = percentages(props.data.map((v) => Math.max(0, finite(v) ?? 0)))
  return {
    head: [messages.value.category, messages.value.value, messages.value.share],
    rows: props.data.map((raw, i) => {
      const v = finite(raw)
      const label = props.labels[i] ?? `#${i + 1}`
      return [label, v === null ? '–' : text(v, label, i), v === null || v < 0 ? '–' : percent(share[i]!)]
    }),
  }
}

/** By angle, so that a thin slice can be hit anywhere along its length. */
function point(event: PointerEvent) {
  const area = (event.currentTarget as Element).getBoundingClientRect()
  const x = event.clientX - area.left - box.width.value / 2
  const y = event.clientY - area.top - height.value / 2
  if (Math.hypot(x, y) > radius.value + 6) {
    active.value = null
    return
  }
  const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1
  active.value = slices.value.findIndex((s) => turn >= s.start && turn < s.end)
}
</script>

<template>
  <ChartFigure
    v-model:active="active"
    :box="box"
    :title="title"
    :height="height"
    :count="slices.length"
    :empty="!slices.length"
    :tip="tip"
    :table="table"
  >
    <template #legend>
      <ul v-if="showLegend && slices.length" class="cw-legend">
        <li v-for="s in slices" :key="s.key"><i class="cw-swatch" :style="{ background: s.color }" />{{ s.label }} <b>{{ percent(s.percent) }}</b></li>
      </ul>
      <p v-if="parts.rejected.length" class="cw-note">{{ messages.negative(names(parts.rejected)) }}</p>
    </template>
    <svg
      :width="box.width.value"
      :height="height"
      aria-hidden="true"
      @pointermove="point"
      @pointerdown="point"
      @pointerleave="$event.pointerType !== 'touch' && (active = null)"
    >
      <g :transform="`translate(${box.width.value / 2} ${height / 2})`">
        <path v-for="s in drawn" :key="s.key" class="cw-slice" :d="s.d" :style="{ fill: s.color }" />
      </g>
    </svg>
    <div v-if="$slots.center" class="cw-center"><slot name="center" :total="parts.total" :text="exact(parts.total)" /></div>
  </ChartFigure>
</template>
