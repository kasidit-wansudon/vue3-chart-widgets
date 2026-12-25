<script setup lang="ts">
defineProps<{ items: { key: string; label: string; color: string; on: boolean }[]; line?: boolean }>()
defineEmits<{ toggle: [key: string] }>()
</script>

<template>
  <div class="cw-legend">
    <button v-for="item in items" :key="item.key" type="button" :aria-pressed="item.on" @click="$emit('toggle', item.key)">
      <i :class="line ? 'cw-key' : 'cw-swatch'" :style="{ background: item.color }" />{{ item.label }}
    </button>
  </div>
</template>
