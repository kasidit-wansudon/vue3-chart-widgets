# vue3-chart-widgets

Reactive chart widget collection for Vue 3. Wraps Chart.js 4 with a clean component API. Line, bar, pie, doughnut, sparkline, heatmap, and KPI cards.

[![Vue](https://img.shields.io/badge/Vue-3.4-green)](https://vuejs.org)
[![Chart.js](https://img.shields.io/badge/Chart.js-4-red)](https://chartjs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Installation

```bash
npm install @kasidit/vue3-chart-widgets chart.js
```

## Components

| Component | Chart Type | Notes |
|-----------|-----------|-------|
| `<LineChart>` | Line | Multi-series, smooth/stepped |
| `<BarChart>` | Bar / Horizontal Bar | Stacked option |
| `<PieChart>` | Pie | |
| `<DoughnutChart>` | Doughnut | Center label slot |
| `<SparklineChart>` | Mini line | Inline, no axes |
| `<HeatmapChart>` | Heatmap matrix | Calendar or grid |
| `<MixedChart>` | Bar + Line combo | Dual Y-axis |
| `<KpiCard>` | N/A | Number + trend + sparkline |
| `<GaugeWidget>` | Gauge arc | Percentage indicator |

## Quick Start

```vue
<template>
  <!-- Line chart -->
  <LineChart
    :labels="months"
    :datasets="[
      { label: 'Revenue', data: revenues, color: '#3B82F6' },
      { label: 'Orders', data: orders, color: '#10B981' }
    ]"
    height="300"
  />

  <!-- Bar chart -->
  <BarChart
    :labels="categories"
    :datasets="[{ label: 'Sales', data: salesData }]"
    :stacked="false"
    height="250"
  />

  <!-- KPI Card -->
  <KpiCard
    title="Total Revenue"
    :value="125430"
    format="currency"
    currency="USD"
    :change="12.5"
    change-label="vs last month"
    :sparkline="revenueHistory"
  />

  <!-- Heatmap -->
  <HeatmapChart
    :data="activityData"
    :x-labels="hours"
    :y-labels="days"
    color-scheme="blue"
  />
</template>
```

## LineChart Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `labels` | `string[]` | required | X-axis labels |
| `datasets` | `Dataset[]` | required | Series data |
| `height` | `number` | `300` | px |
| `smooth` | `boolean` | `true` | Bezier curves |
| `fill` | `boolean` | `false` | Area fill |
| `showGrid` | `boolean` | `true` | Grid lines |
| `showLegend` | `boolean` | `true` | |
| `tooltipFormat` | `function` | | Custom tooltip formatter |
| `yMin` | `number` | auto | Y-axis min |
| `yMax` | `number` | auto | Y-axis max |

## Dataset Type

```typescript
interface Dataset {
  label: string
  data: number[]
  color?: string           // hex, rgb, or tailwind color name
  backgroundColor?: string
  borderWidth?: number
  yAxisID?: string         // for dual Y-axis
  type?: 'line' | 'bar'   // for MixedChart
}
```

## KpiCard Props

| Prop | Type | Description |
|------|------|-------------|
| `title` | `string` | Card title |
| `value` | `number` | Main metric value |
| `format` | `'number'\|'currency'\|'percent'` | Value format |
| `currency` | `string` | e.g. `'USD'`, `'THB'` |
| `change` | `number` | % change (positive = green, negative = red) |
| `changeLabel` | `string` | e.g. `'vs last month'` |
| `sparkline` | `number[]` | Mini chart data |
| `icon` | `string` | Icon name (PrimeIcons) |
| `loading` | `boolean` | Skeleton state |

## Dark Mode

All charts automatically adapt to dark mode via CSS variables:

```css
/* Override defaults */
:root {
  --chart-grid-color: rgba(0,0,0,0.1);
  --chart-text-color: #374151;
}
.dark {
  --chart-grid-color: rgba(255,255,255,0.1);
  --chart-text-color: #D1D5DB;
}
```

## Reactive Updates

```vue
<!-- Charts auto-update when data changes -->
<LineChart :labels="labels" :datasets="datasets" />
<!-- Just update datasets.value → chart animates to new data -->
```

## Project Structure

```
vue3-chart-widgets/
├── src/
│   ├── charts/
│   │   ├── LineChart.vue
│   │   ├── BarChart.vue
│   │   ├── PieChart.vue
│   │   ├── DoughnutChart.vue
│   │   ├── SparklineChart.vue
│   │   ├── HeatmapChart.vue
│   │   └── MixedChart.vue
│   ├── widgets/
│   │   ├── KpiCard.vue
│   │   └── GaugeWidget.vue
│   ├── composables/
│   │   └── useChart.ts         # Reactive Chart.js instance manager
│   └── index.ts
└── examples/
    └── dashboard-demo/
```

## Related Projects

- [vue3-admin-kit](https://github.com/kasidit-wansudon/vue3-admin-kit)
- [ai-report-gen](https://github.com/kasidit-wansudon/ai-report-gen)

## License

MIT
