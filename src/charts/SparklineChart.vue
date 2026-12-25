<script setup lang="ts">
import { computed } from 'vue'
import { areaPath, linePath, thin, type Point } from '../math/curve'
import { extent, finite } from '../math/scale'
import { useOptions } from '../options'

const props = withDefaults(
  defineProps<{
    data: readonly (number | null)[]
    width?: number | string
    height?: number | string
    color?: string
    fill?: boolean
    /** What the line shows, for a screen reader. Leave it out when the text beside it says the same. */
    label?: string
  }>(),
  { width: 120, height: 32, color: 'var(--cw-series-1)' },
)
const { messages, exact } = useOptions()

const size = computed(() => ({ w: Number(props.width) || 120, h: Number(props.height) || 32 }))
const values = computed(() => props.data.map(finite))
const range = computed(() => extent(values.value))

const points = computed<(Point | null)[]>(() => {
  if (!range.value) return []
  const [lo, hi] = range.value
  const { w, h } = size.value
  const pad = 4
  const last = values.value.length - 1
  return thin(values.value, Math.round(w)).map((i) => {
    const v = values.value[i]
    if (v == null) return null
    return {
      x: last ? pad + (i / last) * (w - 2 * pad) : w / 2,
      // Equal values lie in the middle: neither "at the bottom" nor "at the top" would be true.
      y: hi > lo ? h - pad - ((v - lo) / (hi - lo)) * (h - 2 * pad) : h / 2,
    }
  })
})
const end = computed(() => points.value.findLast((p) => p !== null))

const summary = computed(() => {
  if (!props.label) return undefined
  const known = values.value.filter((v) => v !== null)
  if (!range.value) return `${props.label}: ${messages.value.noData}`
  return `${props.label}: ${messages.value.trend(exact(known[0]!), exact(known.at(-1)!), exact(range.value[0]), exact(range.value[1]))}`
})
</script>

<template>
  <svg
    class="cw cw-spark"
    :viewBox="`0 0 ${size.w} ${size.h}`"
    :width="size.w"
    :height="size.h"
    :role="summary ? 'img' : undefined"
    :aria-label="summary"
    :aria-hidden="summary ? undefined : true"
  >
    <path v-if="fill" class="cw-area" :d="areaPath(points, size.h)" :style="{ fill: color }" />
    <path class="cw-line" :d="linePath(points)" :style="{ stroke: color }" />
    <circle v-if="end" class="cw-dot" :cx="end.x" :cy="end.y" r="3" :style="{ fill: color }" />
  </svg>
</template>
