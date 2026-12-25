// What jsdom cannot see: real text widths, layout, colours, focus. Runs in Chrome.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import playwright from 'playwright-core'
import { build, preview } from 'vite'

// ENGINE=firefox or ENGINE=webkit takes that build of Playwright. Without it: the browser at
// CHROME_PATH, else an installed Chrome or Chromium, else the Chromium of Playwright
const engine = playwright[process.env.ENGINE || 'chromium']
const executablePath = process.env.ENGINE ? engine.executablePath() : process.env.CHROME_PATH || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/opt/google/chrome/chrome',
  '/usr/bin/chromium',
  ...[process.env.LOCALAPPDATA, process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)']].map((folder) => `${folder}/Google/Chrome/Application/chrome.exe`),
  engine.executablePath(),
].find((path) => existsSync(path))
if (!executablePath) {
  console.error('No Chrome or Chromium found. Name one: CHROME_PATH=/path/to/chrome npm run test:browser')
  process.exit(1)
}

const demo = new URL('../examples/dashboard-demo/', import.meta.url).pathname
const outDir = new URL('../node_modules/.demo', import.meta.url).pathname
// The minified page: shortening and lowering the CSS is part of what can go wrong.
const config = { root: demo, configFile: `${demo}vite.config.ts`, logLevel: 'error', build: { outDir, emptyOutDir: true } }
await build(config)
const server = await preview({ ...config, preview: { port: Number(process.env.PORT ?? 4179), strictPort: true } })
const browser = await engine.launch({ executablePath })
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
let failed = 0

async function check(name, options, run) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce', ...options })
  const problems = []
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  try {
    await page.goto(server.resolvedUrls.local[0])
    await page.locator('#long svg').waitFor()
    await run(page)
    assert.deepEqual(problems, [])
    console.log(`ok    ${name}`)
  } catch (error) {
    failed++
    console.log(`FAIL  ${name}\n${error.stack}`)
  } finally {
    await page.close()
  }
}

/** Texts of one svg that touch each other, or stick out of it. A Range gives the letters alone; Firefox adds a rim to the box of the element. */
const collisions = (page) => page.evaluate(() => {
  const bad = []
  const letters = (text) => {
    const range = document.createRange()
    range.selectNodeContents(text)
    return range.getBoundingClientRect()
  }
  for (const svg of document.querySelectorAll('.cw-plot > svg')) {
    const frame = svg.getBoundingClientRect()
    const boxes = [...svg.querySelectorAll('text')].map((t) => ({ text: t.textContent, r: letters(t) }))
    boxes.forEach((a, i) => {
      if (a.r.left < frame.left - 1 || a.r.right > frame.right + 1) bad.push(`${a.text} leaves the chart`)
      for (const b of boxes.slice(i + 1)) {
        const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
        const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
        if (x > 1 && y > 3) bad.push(`${a.text} touches ${b.text}`)
      }
    })
  }
  return bad
})

for (const width of [320, 390, 768, 1200]) {
  for (const thai of [false, true]) {
    await check(`labels are readable at ${width} pixels in ${thai ? 'Thai' : 'English'}`, { viewport: { width, height: 900 } }, async (page) => {
      if (thai) await page.getByRole('button', { name: 'ไทย' }).click()
      assert.deepEqual(await collisions(page), [])
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    })
  }
}

await check('a chart follows the width of its box, also when it was hidden before', {}, async (page) => {
  const box = page.locator('#bars')
  const width = () => box.locator('.cw-plot > svg').evaluate((svg) => svg.width.baseVal.value)
  await box.evaluate((el) => (el.style.width = '300px'))
  await page.waitForFunction(() => document.querySelector('#bars .cw-plot > svg').width.baseVal.value === 300)
  await box.evaluate((el) => (el.style.display = 'none'))
  await page.waitForTimeout(100)
  assert.equal(await width(), 300)
  await box.evaluate((el) => Object.assign(el.style, { display: '', width: '350px' }))
  await page.waitForFunction(() => document.querySelector('#bars .cw-plot > svg').width.baseVal.value === 350)
  assert.deepEqual(await collisions(page), [])
})

await check('the tooltip stays inside the chart at every value', { viewport: { width: 360, height: 900 } }, async (page) => {
  for (const id of ['line', 'stacked', 'bars', 'doughnut', 'heat']) {
    const plot = page.locator(`#${id} .cw-plot`)
    await plot.focus()
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('ArrowRight')
      const [tip, box] = [await plot.locator('.cw-tip').boundingBox(), await plot.boundingBox()]
      assert.ok(tip.x >= box.x - 1 && tip.x + tip.width <= box.x + box.width + 1, `${id}, value ${i}: ${tip.x} + ${tip.width}`)
    }
  }
})

await check('hover, keyboard and table give the same value', {}, async (page) => {
  const line = page.locator('#line')
  const plot = line.locator('.cw-plot')
  await plot.focus()
  await page.keyboard.press('End')
  const byKey = await line.locator('.cw-tip b').first().textContent()
  const { width } = await plot.boundingBox()
  await plot.hover({ position: { x: width - 20, y: 60 } })
  assert.equal(await line.locator('.cw-tip b').first().textContent(), byKey)
  await line.getByRole('button', { name: 'Show as table' }).click()
  assert.equal(await line.locator('tbody tr').last().locator('td').first().textContent(), byKey)
})

await check('a thin slice can be hit by its angle', {}, async (page) => {
  const plot = page.locator('#pie .cw-plot')
  const { width, height } = await plot.boundingBox()
  // 52 to 65 percent of the turn is "Cash"; 58 percent lies just left of the bottom.
  await plot.hover({ position: { x: width / 2 - 45, y: height / 2 + 80 } })
  assert.match(await plot.locator('.cw-tip').textContent(), /Cash/)
})

await check('the spike among 20,000 readings is drawn', {}, async (page) => {
  const { line, plot } = await page.evaluate(() => ({
    line: document.querySelector('#long .cw-line').getBBox().height,
    plot: document.querySelector('#long .cw-plot').clientHeight,
  }))
  assert.ok(line > plot * 0.45, `${line} of ${plot}`)
})

for (const dark of [false, true]) {
  await check(`no axe findings, charts and tables, ${dark ? 'dark' : 'light'}`, {}, async (page) => {
    if (dark) await page.getByRole('button', { name: 'Dark' }).click()
    await page.addScriptTag({ path: axe })
    const findings = () => page.evaluate(async () => (await axe.run(document.querySelector('main'))).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`))
    assert.deepEqual(await findings(), [])
    for (const button of await page.getByRole('button', { name: 'Show as table' }).all().then((all) => all.reverse())) await button.click()
    assert.deepEqual(await findings(), [])
    const surface = await page.locator('thead th').first().evaluate((el) => getComputedStyle(el).backgroundColor)
    assert.equal(surface, dark ? 'rgb(25, 25, 25)' : 'rgb(255, 255, 255)')
  })
}

await browser.close()
await server.close()
process.exitCode = failed ? 1 : 0
