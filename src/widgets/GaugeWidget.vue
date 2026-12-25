<script setup lang="ts">
import { computed, useId } from 'vue'
import { arcPath } from '../math/parts'
import { finite } from '../math/scale'
import { useOptions, type NumberFormat } from '../options'
import { useTween } from '../useTween'

export interface GaugeBand {
  /** The band ends here, this value included. */
  upTo: number
  status: 'good' | 'warning' | 'critical'
  /** Shown as text: colour alone does not reach everybody. */
  label: string
}

const props = withDefaults(
  defineProps<{
    value: number | null
    title: string
    min?: number
    max?: number
    format?: NumberFormat
    currency?: string
    bands?: readonly GaugeBand[]
    size?: number | string
  }>(),
  { min: 0, max: 100, format: 'percent', size: 180 },
)

const { messages, figure } = useOptions()
const id = useId()
const SWEEP = 2 / 3

const known = computed(() => finite(props.value))
/** The arc stops at its ends. The number does not: 130 % is shown as 130 %. */
const part = computed(() => {
  if (known.value === null || !(props.max > props.min)) return 0
  return Math.min(1, Math.max(0, (known.value - props.min) / (props.max - props.min)))
})
const shown = useTween(() => new Map([['value', part.value]]))

const band = computed(() => {
  const v = known.value
  if (v === null || !props.bands?.length) return null
  const sorted = [...props.bands].sort((a, b) => a.upTo - b.upTo)
  return sorted.find((b) => v <= b.upTo) ?? sorted.at(-1)!
})
const show = (v: number) => figure(v, props.format, props.currency)
const text = computed(() => (known.value === null ? messages.value.noData : show(known.value)))
const arc = (to: number) => arcPath(100, 78, 94, 0, SWEEP * to)
const ends = computed(() => ({ role: 'meter', 'aria-valuemin': props.min, 'aria-valuemax': props.max,
  'aria-valuenow': Math.min(props.max, Math.max(props.min, known.value ?? props.min)),
  'aria-valuetext': band.value ? `${text.value}, ${band.value.label}` : text.value }))
</script>

<template>
  <div class="cw cw-gauge" :style="{ width: `${Number(size) || 180}px` }" v-bind="ends" :aria-labelledby="id">
    <svg viewBox="0 0 200 156" aria-hidden="true">
      <g :transform="`rotate(${-SWEEP * 180} 100 100)`">
        <path class="cw-track" :d="arc(1)" />
        <path v-if="(shown.get('value') ?? 0) > 0" :class="band ? `cw-fill-${band.status}` : 'cw-fill'" :d="arc(shown.get('value')!)" />
      </g>
    </svg>
    <p class="cw-gauge-value">{{ known === null ? '–' : text }}</p>
    <p :id="id" class="cw-gauge-title">{{ title }}</p>
    <p v-if="band" class="cw-gauge-band"><i class="cw-swatch" :class="`cw-bg-${band.status}`" />{{ band.label }}</p>
  </div>
</template>
