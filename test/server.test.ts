// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { BarChart, DoughnutChart, GaugeWidget, HeatmapChart, KpiCard, LineChart, SparklineChart } from '../src'

it('renders on a server, where there is no window', async () => {
  const series = { labels: ['a', 'b'], datasets: [{ label: 'x', data: [1, 2] }] }
  const html = await renderToString(createSSRApp({
    render: () => [
      h(LineChart, series),
      h(BarChart, series),
      h(DoughnutChart, { labels: ['a'], data: [1] }),
      h(HeatmapChart, { data: [[1]], xLabels: ['a'], yLabels: ['b'] }),
      h(KpiCard, { title: 'T', value: 5, change: 1 }),
      h(GaugeWidget, { title: 'G', value: 5 }),
      h(SparklineChart, { data: [1, 2] }),
    ],
  }))
  expect(html.match(/<svg/g)).toHaveLength(6)
  expect(html).not.toMatch(/NaN|undefined/)
})
