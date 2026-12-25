<script setup lang="ts">
import { computed, useId } from 'vue'
import SparklineChart from '../charts/SparklineChart.vue'
import { finite } from '../math/scale'
import { useOptions, type NumberFormat } from '../options'

const props = withDefaults(
  defineProps<{
    title: string
    /** `null` while there is no value. */
    value: number | null
    format?: NumberFormat
    /** ISO code such as `USD` or `THB`; needed for `format="currency"`. */
    currency?: string
    /** Difference in percent: 12.5 means +12.5 %. */
    change?: number | null
    changeLabel?: string
    /** `down` for figures that should fall, such as costs or returns. */
    better?: 'up' | 'down'
    sparkline?: readonly (number | null)[]
    loading?: boolean
  }>(),
  { format: 'number', better: 'up' },
)
defineSlots<{ icon?(): unknown }>()

const { locale, messages, figure } = useOptions()
const id = useId()
const text = computed(() => (finite(props.value) === null ? '–' : figure(props.value!, props.format, props.currency)))

const delta = computed(() => {
  const change = finite(props.change)
  if (change === null) return null
  // Decide after rounding: +0.04 is shown as 0 %, and 0 % has no arrow and no colour.
  const rounded = Math.round(change * 10) / 10
  const direction = Math.sign(rounded)
  return {
    text: new Intl.NumberFormat(locale.value, { style: 'unit', unit: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(rounded),
    arrow: ['▼', '', '▲'][direction + 1],
    mood: direction === 0 ? 'flat' : direction > 0 === (props.better === 'up') ? 'good' : 'bad',
  }
})
</script>

<template>
  <div class="cw cw-kpi" role="group" :aria-labelledby="id" :aria-busy="loading">
    <p :id="id" class="cw-kpi-title"><slot name="icon" />{{ title }}</p>
    <template v-if="loading">
      <span class="cw-unseen">{{ messages.loading }}</span>
      <i class="cw-bone cw-bone-value" /><i class="cw-bone" />
    </template>
    <template v-else>
      <p class="cw-kpi-value">{{ text }}</p>
      <div class="cw-kpi-foot">
        <p v-if="delta" class="cw-kpi-change">
          <span :class="`cw-${delta.mood}`"><i v-if="delta.arrow" aria-hidden="true">{{ delta.arrow }}</i> {{ delta.text }}</span>
          {{ changeLabel }}
        </p>
        <SparklineChart v-if="sparkline?.length" :data="sparkline" fill />
      </div>
    </template>
  </div>
</template>
