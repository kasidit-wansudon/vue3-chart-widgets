import { computed, inject, toValue, type InjectionKey, type MaybeRefOrGetter, type Plugin } from 'vue'

const english = {
  showTable: 'Show as table',
  showChart: 'Show as chart',
  more: (rows: number) => `Show ${rows} more`,
  noData: 'No data',
  category: 'Category',
  value: 'Value',
  share: 'Share',
  other: 'Other',
  untitled: 'Chart',
  loading: 'Loading',
  /** Read by a screen reader when the chart gets the focus. */
  hint: 'Arrow keys read the values.',
  negative: (names: string) => `Not drawn because negative: ${names}`,
  trend: (from: string, to: string, low: string, high: string) => `From ${from} to ${to}, lowest ${low}, highest ${high}`,
}

export type Messages = typeof english

export const thai: Messages = {
  showTable: 'แสดงเป็นตาราง',
  showChart: 'แสดงเป็นกราฟ',
  more: (rows) => `แสดงเพิ่มอีก ${rows} แถว`,
  noData: 'ไม่มีข้อมูล',
  category: 'หมวดหมู่',
  value: 'ค่า',
  share: 'สัดส่วน',
  other: 'อื่น ๆ',
  untitled: 'กราฟ',
  loading: 'กำลังโหลด',
  hint: 'กดปุ่มลูกศรเพื่ออ่านค่า',
  negative: (names) => `ไม่ได้วาดเพราะค่าติดลบ: ${names}`,
  trend: (from, to, low, high) => `จาก ${from} เป็น ${to} ต่ำสุด ${low} สูงสุด ${high}`,
}

export interface ChartOptions {
  /** For numbers. May be a ref, so the charts follow a language switch. Default `en-US`. */
  locale?: MaybeRefOrGetter<string>
  /** Texts of the charts. Anything left out stays English. */
  messages?: MaybeRefOrGetter<Partial<Messages>>
}

const key: InjectionKey<ChartOptions> = Symbol('chart-widgets')

/** `app.use(chartWidgets, { locale, messages })`. Without it the charts are English. */
export const chartWidgets: Plugin<[ChartOptions?]> = {
  install: (app, options = {}) => void app.provide(key, options),
}

export type NumberFormat = 'number' | 'currency' | 'percent'

export function useOptions() {
  const options = inject(key, {})
  const locale = computed(() => toValue(options.locale) || 'en-US')
  const messages = computed<Messages>(() => ({ ...english, ...toValue(options.messages) }))

  /** For tooltips and tables: exact, but without the noise of 0.1 + 0.2. */
  function exact(value: number): string {
    const tiny = value !== 0 && Math.abs(value) < 1e-4
    return new Intl.NumberFormat(locale.value, tiny ? { maximumSignificantDigits: 4 } : { maximumFractionDigits: 6 }).format(value)
  }

  /** For an axis: all ticks get the same number of decimals, and 20,000 becomes 20K. */
  function axis(value: number, decimals: number, largest: number): string {
    const compact = largest >= 10_000
    return new Intl.NumberFormat(locale.value, compact
      ? { notation: 'compact', maximumFractionDigits: 2 }
      : { minimumFractionDigits: Math.min(decimals, 20), maximumFractionDigits: Math.min(decimals, 20) },
    ).format(value)
  }

  /** `percent` takes 12.5 for 12.5 %, not 0.125. */
  function figure(value: number, format: NumberFormat, currency?: string): string {
    if (format === 'percent') return new Intl.NumberFormat(locale.value, { style: 'unit', unit: 'percent', maximumFractionDigits: 2 }).format(value)
    if (format === 'currency') {
      try {
        const whole = Number.isInteger(value) ? { minimumFractionDigits: 0 } : {}
        return new Intl.NumberFormat(locale.value, { style: 'currency', currency, ...whole }).format(value)
      } catch {
        // Intl throws for a missing or misspelled code. A wrong prop must not take the page down.
        console.warn(`[chart-widgets] "${currency}" is not a currency code; showing a plain number.`)
      }
    }
    return new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }).format(value)
  }

  return { locale, messages, exact, axis, figure }
}
