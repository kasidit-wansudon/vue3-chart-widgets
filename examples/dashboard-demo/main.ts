import { createApp, ref } from 'vue'
import { chartWidgets, thai } from '@kasidit/vue3-chart-widgets'
import '@kasidit/vue3-chart-widgets/style.css'
import Demo from './Demo.vue'

const language = ref<'en' | 'th'>('en')

createApp(Demo, { language, onLanguage: (next: 'en' | 'th') => (language.value = next) })
  .use(chartWidgets, {
    locale: () => (language.value === 'th' ? 'th-TH' : 'en-US'),
    messages: () => (language.value === 'th' ? thai : {}),
  })
  .mount('#app')
