<script setup lang="ts">
/** What every chart shares: caption, table alternative, focus and arrow keys, tooltip, spoken values. */
import { computed, ref, useId, watch } from 'vue'
import { useOptions } from '../options'
import type { Box } from '../useBox'

export interface Table { head: string[]; rows: string[][] }
export interface Tip { x: number; y: number; title: string; rows: { key: string; color: string; label: string; value: string }[] }

const props = defineProps<{
  box: Box
  title?: string
  /** Name when there is no title, for example the only series. */
  fallbackName?: string
  height: number
  /** Number of positions the arrow keys visit. */
  count: number
  /** Positions per row, for a grid in which up and down mean something. */
  columns?: number
  empty: boolean
  tip: Tip | null
  /** A function: the table costs nothing until somebody opens it. */
  table: () => Table
}>()
const active = defineModel<number | null>('active', { required: true })
defineSlots<{ default(): unknown; legend(): unknown }>()

const PAGE = 200
const { messages } = useOptions()
const id = useId()

const asTable = ref(false)
const limit = ref(PAGE)
const table = computed(() => (asTable.value ? props.table() : null))

// Only for the keyboard. A mouse crossing the chart would start a flood of words.
const byKey = ref(false)
const spoken = computed(() => {
  if (!props.tip || !byKey.value) return ''
  const { title, rows } = props.tip
  return `${title}: ${rows.map((r) => (r.label ? `${r.label} ${r.value}` : r.value)).join(', ')}`
})
const tipStyle = computed(() => {
  if (!props.tip) return {}
  const { x, y } = props.tip
  const width = props.box.width.value
  return {
    ...(x > width / 2 ? { right: `${width - x + 12}px` } : { left: `${x + 12}px` }),
    ...(y > props.height / 2 ? { bottom: `${props.height - y}px` } : { top: `${y}px` }),
  }
})

// The data got shorter while a value was selected.
watch(() => props.count, (count) => {
  if (active.value !== null && active.value >= count) active.value = null
})

function onKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || !props.count) return
  const at = active.value
  const row = props.columns ?? 1
  const to: Record<string, () => number | null> = {
    ArrowRight: () => (at === null ? 0 : props.columns && at % row === row - 1 ? at : at + 1),
    ArrowLeft: () => (at === null ? 0 : props.columns && at % row === 0 ? at : at - 1),
    ArrowDown: () => (at === null ? 0 : at + row),
    ArrowUp: () => (at === null ? 0 : at - row),
    Home: () => 0,
    End: () => props.count - 1,
    Escape: () => null,
  }
  const move = to[event.key]
  if (!move) return
  if (event.key !== 'Escape') event.preventDefault()
  const next = move()
  byKey.value = true
  if (next === null || (next >= 0 && next < props.count)) active.value = next
}
</script>

<template>
  <figure class="cw" :aria-labelledby="`${id}-name`">
    <figcaption class="cw-head">
      <span :id="`${id}-name`" :class="title ? 'cw-title' : 'cw-unseen'">{{ title || fallbackName || messages.untitled }}</span>
      <button v-if="!empty" type="button" class="cw-switch" @click="asTable = !asTable">
        {{ asTable ? messages.showChart : messages.showTable }}
      </button>
    </figcaption>

    <div v-if="table" class="cw-table" tabindex="0" role="region" :aria-labelledby="`${id}-name`">
      <table>
        <thead>
          <tr><th v-for="(cell, i) in table.head" :key="i" scope="col">{{ cell }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in table.rows.slice(0, limit)" :key="i">
            <th scope="row">{{ row[0] }}</th>
            <td v-for="(cell, k) in row.slice(1)" :key="k">{{ cell }}</td>
          </tr>
        </tbody>
      </table>
      <button v-if="table.rows.length > limit" type="button" class="cw-switch" @click="limit += PAGE">
        {{ messages.more(Math.min(PAGE, table.rows.length - limit)) }}
      </button>
    </div>

    <template v-if="!asTable">
      <slot name="legend" />
    </template>
    <!-- v-show, not v-if: the drawing keeps its width and its state behind the table. -->
    <div
      v-show="!asTable"
      :ref="(el) => (box.element.value = el as HTMLElement | null)"
      class="cw-plot"
      :style="{ height: `${height}px` }"
      :tabindex="empty ? undefined : 0"
      :role="empty ? undefined : 'application'"
      :aria-labelledby="empty ? undefined : `${id}-name`"
      :aria-describedby="empty ? undefined : `${id}-hint`"
      @keydown="onKey"
      @pointermove="byKey = false"
      @blur="active = null"
    >
      <p v-if="empty" class="cw-empty">{{ messages.noData }}</p>
      <slot v-else />
      <div v-if="tip" class="cw-tip" :style="tipStyle" aria-hidden="true">
        <span class="cw-tip-title">{{ tip.title }}</span>
        <span v-for="row in tip.rows" :key="row.key" class="cw-tip-row">
          <i class="cw-key" :style="{ background: row.color }" /><b>{{ row.value }}</b> {{ row.label }}
        </span>
      </div>
    </div>
    <span :id="`${id}-hint`" hidden>{{ messages.hint }}</span>
    <span class="cw-unseen" aria-live="polite">{{ spoken }}</span>
  </figure>
</template>
