# vue3-chart-widgets

Charts and key figures for Vue 3 dashboards, drawn as plain SVG. No chart library underneath: Vue is the only dependency.

Line, bar, doughnut, pie and heatmap charts have a second form. One click turns them into a real table with all values, and the arrow keys walk through the points while the value is announced to a screen reader. So the numbers do not depend on a mouse, on good eyes or on telling two colours apart.

![The demo page: key figures with a sparkline, a gauge, a line chart with a gap in July, stacked and horizontal bars, a doughnut and a pie](docs/dashboard.png)

| Component | Shows |
|---|---|
| `LineChart` | One or more series; smooth, straight or stepped; optional area |
| `BarChart` | Grouped or stacked, upright or lying |
| `DoughnutChart`, `PieChart` | Parts of a whole, with a slot in the middle of the doughnut |
| `HeatmapChart` | A grid of values, in one colour or around a midpoint |
| `SparklineChart` | A small line for a sentence or a table cell |
| `KpiCard` | One number, its change, a sparkline |
| `GaugeWidget` | One number between two limits |

## Quick start

The package is not on npm. This fetches it from GitHub and builds it, for which Node 22.12 or newer is needed; your project needs Vue 3.5 or newer.

```bash
npm install --allow-git=root github:kasidit-wansudon/vue3-chart-widgets
```

npm 12 refuses packages from git without `--allow-git`; npm 10 ignores the option. npm 12 also reports that it did not run the `prepare` script. That is fine: the package is already built when it arrives.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { BarChart, HeatmapChart, KpiCard, LineChart } from '@kasidit/vue3-chart-widgets'
import '@kasidit/vue3-chart-widgets/style.css'

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
const revenue = ref([42000, 45500, 39800, null, 51200, 56900])
const orders = [310, 342, 295, 330, 371, 402]
</script>

<template>
  <KpiCard
    title="Revenue in June"
    :value="56900"
    format="currency"
    currency="USD"
    :change="11.1"
    change-label="vs May"
    :sparkline="revenue"
  />

  <LineChart title="Revenue, April missing" :labels="months" :datasets="[{ label: 'Revenue', data: revenue }]" height="260" />
  <button @click="revenue = revenue.map((v) => v && Math.round(30000 + Math.random() * 30000))">New numbers</button>

  <BarChart title="Orders" :labels="months" :datasets="[{ label: 'Orders', data: orders, color: '#10B981' }]" height="220" />

  <HeatmapChart
    title="Visitors"
    :data="[[4, 18, 25], [7, 21, null]]"
    :x-labels="['Morning', 'Noon', 'Evening']"
    :y-labels="['Sat', 'Sun']"
    color-scheme="blue"
  />
</template>
```

All components on one page, in light and dark, in English and Thai:

```bash
git clone https://github.com/kasidit-wansudon/vue3-chart-widgets
cd vue3-chart-widgets
npm install
npm run dev
```

## What the charts do with difficult data

- **A missing value is a gap.** `null`, `NaN` and `Infinity` are never drawn as zero and never bridged by a line. The table shows a dash.
- **Smooth lines stay honest.** The curve never goes higher or lower than the two values it connects, so nothing dips below zero between two zeros.
- **Bars start at zero**, always. A line does not have to; use `y-min` if it should.
- **Negative values** stack downwards. A pie cannot show them, so it says which ones it left out.
- **Percentages add up to 100**, in the legend and in the table. Three equal parts are 33.4, 33.3 and 33.3.
- **Too many slices:** the smallest ones become "Other" (`max-slices`, default 8). The table still lists each of them.
- **Long series:** with more than four points per pixel, the lowest and highest of every pixel column are drawn. A single spike among 20,000 readings stays visible.
- **New data moves in** from the picture on the screen, also when it arrives during a movement. With "reduce motion" switched on in the system, or with thousands of points, it changes at once.

## Props

`LineChart` and `BarChart`:

| Prop | Default | |
|---|---|---|
| `labels` | required | `string[]` |
| `datasets` | required | `{ label, data, color? }[]`; `color` is any CSS colour |
| `title` | | Caption, and name for a screen reader |
| `height` | `300` | Pixels. The width follows the box around the chart. |
| `show-grid`, `show-legend` | `true` | The legend appears from two series on; a click hides a series, and hiding the last one brings all back |
| `tooltip-format` | | `(value, { series, label, index }) => string`, for tooltip, table and screen reader |
| `axis-format` | | `(value) => string` |
| `smooth`, `stepped`, `fill` | `true`, `false`, `false` | Line only. With `fill` the axis includes zero. |
| `y-min`, `y-max` | from the data | Line only. What lies outside is cut off. |
| `stacked`, `horizontal` | `false` | Bar only |

The others:

| Component | Props |
|---|---|
| `DoughnutChart` | `labels`, `data`, `colors`, `title`, `height`, `cutout` (0 to 1), `max-slices`, `show-legend`, `tooltip-format`; slot `center` with `total` and `text` |
| `PieChart` | The same without `cutout` and slot |
| `HeatmapChart` | `data` (one array per row), `x-labels`, `y-labels`, `color-scheme` (`blue`, `orange`, `green`, `violet`, `red`, a CSS colour, or `blue-red` with `midpoint`), `min`, `max`, `title`, `height`, `tooltip-format` |
| `SparklineChart` | `data`, `width`, `height`, `color`, `fill`, `label` (without it a screen reader skips the line) |
| `KpiCard` | `title`, `value`, `format` (`number`, `currency`, `percent`), `currency`, `change`, `change-label`, `better` (`down` for costs: then falling is green), `sparkline`, `loading`; slot `icon` |
| `GaugeWidget` | `title`, `value`, `min`, `max`, `format`, `currency`, `size`, `bands` (`{ upTo, status, label }[]`) |

`percent` expects 12.5 for 12.5 %.

## Colours and dark mode

Dark colours apply inside any element with the class `dark` or with `data-theme="dark"`. To use your own, set these on `:root` or on any element around a chart:

```css
:root {
  --chart-1: #0f766e;            /* first series; up to --chart-8 */
  --chart-text-color: #374151;
  --chart-strong-color: #111827; /* titles and figures */
  --chart-grid-color: #e5e7eb;
  --chart-surface: #ffffff;      /* what is behind the chart; used for the gaps between marks */
}
.dark {
  --chart-surface: #111827;
}
```

A series without `color` takes the colour of its position in `datasets` and keeps it when others are hidden through the legend. If you filter the array yourself, set `color`. From the ninth series on the colours repeat.

## Other languages

```ts
import { chartWidgets, thai } from '@kasidit/vue3-chart-widgets'

app.use(chartWidgets, { locale: 'th-TH', messages: thai })
```

`locale` is for the numbers, `messages` for the few words of the charts. Both may be refs or functions, so the charts follow a language switch. For other languages pass your own object; the type is `Messages`.

## Limits

- No second value axis. Two scales in one chart suggest a connection that depends only on how they are chosen; use two charts.
- No zoom, no time axis: labels are evenly spaced, whatever dates they contain. No calendar heatmap.
- Thinning is for lines. Several hundred bars or many thousand heatmap cells become slow and unreadable.
- On a server the charts are drawn 600 pixels wide and take their real width in the browser.
- Checked on 25 December 2026 in Chromium 161, Firefox 162 and WebKit 27.2, the engine of Safari (the builds of Playwright 1.66). Not checked in Safari itself or on a phone. With the keyboard and with [axe](https://github.com/dequelabs/axe-core), not with a real screen reader.

## Tests

```bash
npm test               # axis, curves, tables, keyboard, movement, server rendering
npm run test:browser   # text overlap at four widths, tooltips, contrast; needs Chrome or Chromium (CHROME_PATH=/path/to/chrome names one)
npm run typecheck
```

The browser test uses Chrome or Chromium. For the other two engines: `npx playwright-core install firefox webkit`, then `ENGINE=firefox npm run test:browser` or `ENGINE=webkit npm run test:browser`.

## License

[MIT](LICENSE)
