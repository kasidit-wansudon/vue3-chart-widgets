<script setup lang="ts">
import { computed, ref, type Ref } from 'vue'
import {
  BarChart, DoughnutChart, GaugeWidget, HeatmapChart, KpiCard, LineChart, PieChart, SparklineChart, type GaugeBand,
} from '@kasidit/vue3-chart-widgets'

const props = defineProps<{ language: Ref<'en' | 'th'> }>()
defineEmits<{ language: [next: 'en' | 'th'] }>()
const thai = computed(() => props.language.value === 'th')
const t = (en: string, th: string) => (thai.value ? th : en)

// A made-up coffee shop. The generator always gives the same numbers for the same week.
const week = ref(1)
function random(seed: number) {
  let s = seed * 2654435761
  return () => (s = Math.imul(s ^ (s >>> 15), 2246822519) + 1, ((s ^ (s >>> 13)) >>> 0) / 2 ** 32)
}
const month = new Date(2026, 0)
const months = computed(() => Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat(thai.value ? 'th' : 'en', { month: 'short' }).format(new Date(2026, month.getMonth() + i))))
const revenue = computed(() => {
  const r = random(week.value)
  return months.value.map((_, i) => (i === 6 ? null : Math.round(18000 + i * 900 + r() * 9000)))
})
const costs = computed(() => {
  const r = random(week.value + 50)
  return months.value.map((_, i) => Math.round(11000 + i * 500 + r() * 3000))
})
const quarters = ['Q1', 'Q2', 'Q3', 'Q4']
const change = computed(() => {
  const r = random(week.value + 7)
  return [t('Beans', 'เมล็ดกาแฟ'), t('Rent', 'ค่าเช่า'), t('Bakery', 'เบเกอรี่')].map((label, k) => ({
    label, data: quarters.map(() => Math.round((r() - (k === 1 ? 0.8 : 0.3)) * 4000)),
  }))
})
const products = computed(() => thai.value
  ? ['เอสเปรสโซ', 'ลาเต้', 'กาแฟสกัดเย็นหมักยี่สิบชั่วโมง', 'ชาไทย', 'ครัวซองต์']
  : ['Espresso', 'Latte', 'Cold brew, steeped for twenty hours', 'Thai tea', 'Croissant'])
const sold = computed(() => { const r = random(week.value + 9); return products.value.map(() => Math.round(120 + r() * 700)) })
const hours = Array.from({ length: 13 }, (_, i) => `${i + 7}:00`)
const days = computed(() => Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat(thai.value ? 'th' : 'en', { weekday: 'short' }).format(new Date(2026, 0, 5 + i))))
const visits = computed(() => {
  const r = random(week.value + 3)
  return days.value.map((_, d) => hours.map((_, h) => (d === 6 && h < 3 ? null : Math.round(60 * Math.exp(-((h - 2) ** 2) / 6) + 30 * Math.exp(-((h - 8) ** 2) / 5) + r() * 15))))
})
const load: GaugeBand[] = [
  { upTo: 70, status: 'good', label: 'Enough room' },
  { upTo: 90, status: 'warning', label: 'Nearly full' },
  { upTo: 100, status: 'critical', label: 'Full' },
]
const seats = computed(() => 40 + Math.round(random(week.value + 21)() * 60))
const sensor = Array.from({ length: 20_000 }, (_, i) => (i === 12_345 ? 99 : 90 + Math.sin(i / 900) * 2 + ((i * 7919) % 100) / 100))
const dark = ref(false)
</script>

<template>
  <main :class="{ dark }">
    <header>
      <h1>{{ t('Coffee shop', 'ร้านกาแฟ') }} <small>{{ t('invented numbers', 'ตัวเลขสมมติ') }}</small></h1>
      <button type="button" @click="week++">{{ t('Next week', 'สัปดาห์ถัดไป') }}</button>
      <button type="button" :aria-pressed="dark" @click="dark = !dark">{{ t('Dark', 'โหมดมืด') }}</button>
      <button type="button" @click="$emit('language', thai ? 'en' : 'th')">{{ thai ? 'English' : 'ไทย' }}</button>
    </header>

    <section class="figures">
      <KpiCard :title="t('Revenue', 'รายรับ')" :value="125430" format="currency" currency="THB" :change="12.5" :change-label="t('vs last month', 'เทียบเดือนก่อน')" :sparkline="revenue" />
      <KpiCard :title="t('Returned orders', 'ออเดอร์ที่ถูกคืน')" :value="3.2" format="percent" :change="0.8" better="down" :change-label="t('vs last month', 'เทียบเดือนก่อน')" />
      <KpiCard :title="t('Average rating', 'คะแนนเฉลี่ย')" :value="null" loading />
      <GaugeWidget :title="t('Seats taken', 'ที่นั่งที่ใช้')" :value="seats" :bands="load" />
    </section>

    <section id="line" class="wide">
      <LineChart
        :title="t('Revenue and costs, July missing', 'รายรับและต้นทุน ไม่มีข้อมูลเดือนกรกฎาคม')"
        :labels="months"
        :datasets="[{ label: t('Revenue', 'รายรับ'), data: revenue }, { label: t('Costs', 'ต้นทุน'), data: costs }]"
        :tooltip-format="(v) => `฿${v.toLocaleString('en')}`"
        height="280"
      />
    </section>
    <section id="stacked"><BarChart :title="t('Profit by quarter', 'กำไรรายไตรมาส')" :labels="quarters" :datasets="change" stacked height="280" /></section>
    <section id="bars"><BarChart :title="t('Cups and pieces sold', 'จำนวนที่ขายได้')" :labels="products" :datasets="[{ label: t('Sold', 'ขายได้'), data: sold }]" horizontal height="220" /></section>
    <section id="doughnut">
      <DoughnutChart :title="t('Share of sales', 'สัดส่วนยอดขาย')" :labels="products" :data="sold" height="240">
        <template #center="{ text }"><strong>{{ text }}</strong>{{ t('sold', 'ชิ้น') }}</template>
      </DoughnutChart>
    </section>
    <section id="pie"><PieChart :title="t('Paid by', 'วิธีจ่ายเงิน')" :labels="[t('Card', 'บัตร'), t('Cash', 'เงินสด'), 'QR']" :data="[52, 13, 35]" height="240" /></section>
    <section id="heat" class="wide"><HeatmapChart :title="t('Visitors by hour, late opening on Sunday', 'ลูกค้าตามชั่วโมง วันอาทิตย์เปิดสาย')" :data="visits" :x-labels="hours" :y-labels="days" /></section>
    <section id="long" class="wide">
      <LineChart
        :title="t('Boiler temperature, 20,000 readings, one spike', 'อุณหภูมิหม้อต้ม 20,000 ค่า มีค่ากระโดดหนึ่งค่า')"
        :labels="sensor.map((_, i) => `${Math.floor(i / 60)}:${String(i % 60).padStart(2, '0')}`)"
        :datasets="[{ label: '°C', data: sensor }]"
        :smooth="false"
        height="180"
      />
    </section>
    <p>{{ t('In a line of text:', 'ในบรรทัดข้อความ:') }} <SparklineChart :data="costs" label="Costs" :width="90" :height="22" /></p>
  </main>
</template>

<style>
body { margin: 0; font-family: system-ui, sans-serif; }
main { min-height: 100vh; box-sizing: border-box; padding: 24px max(16px, calc(50vw - 560px)); display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 36px 48px; background: #fff; color: #191919; }
main.dark { background: #191919; color: #efefef; color-scheme: dark; }
main > * { min-width: 0; }
header, .figures, .wide, main > p { grid-column: 1 / -1; }
header { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
h1 { margin: 0 auto 0 0; font-size: 22px; }
h1 small { font-size: 13px; font-weight: 400; }
header button { padding: 6px 12px; border: 1px solid currentColor; border-radius: 6px; background: none; color: inherit; font: inherit; font-size: 14px; }
.figures { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 24px 36px; }
.cw-center strong { font-size: 24px; }
</style>
