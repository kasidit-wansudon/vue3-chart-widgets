import { h, type FunctionalComponent } from 'vue'
import DoughnutChart from './DoughnutChart.vue'

type Props = Omit<InstanceType<typeof DoughnutChart>['$props'], 'cutout'>

/** A doughnut without the hole. */
const PieChart: FunctionalComponent<Props> = (_props, { attrs }) => h(DoughnutChart, { ...(attrs as unknown as Props), cutout: 0 })
PieChart.displayName = 'PieChart'
PieChart.inheritAttrs = false

export default PieChart
