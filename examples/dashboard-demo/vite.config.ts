import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const src = `${import.meta.dirname}/../../src`

// The demo imports the package by its name, but gets the source: a change is visible at once.
export default defineConfig({
  root: import.meta.dirname,
  plugins: [vue()],
  resolve: {
    alias: {
      '@kasidit/vue3-chart-widgets/style.css': `${src}/style.css`,
      '@kasidit/vue3-chart-widgets': `${src}/index.ts`,
    },
  },
})
