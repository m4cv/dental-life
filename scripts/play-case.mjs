// Plays dental cases in a real browser, from sitting down to the doctor's mark, the way a careful student would:
//   node scripts/play-case.mjs outDir caseId[,caseId…]        (serve the build first)
import fs from 'node:fs'
import { chromium } from 'playwright-core'

const [out, ids, stopAt] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const URL = process.env.SMOKE_URL ?? 'http://127.0.0.1:4173/'
const [W, H] = [844, 390]
let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
for (const id of ids.split(',')) {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)))
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)))
  const shot = (n) => page.screenshot({ path: `${out}/${id}-${n}.png`, timeout: 60000 })
  const T = (t) => page.getByTestId(t)
  await page.goto(`${URL}?routine=done&prep=done&day=tue&at=-186.3,-493.7,0&case=${id}`)
  await page.getByRole('button', { name: 'New Game' }).click()
  await T('btn-interact').waitFor({ timeout: 60000 })
  await T('btn-interact').click()
  await T('case-begin').waitFor({ timeout: 30000 })
  await shot('0-intro')
  await T('case-begin').click()
  for (const b of await page.locator('[data-testid^="ask-"]').all()) await b.click()
  await page.waitForTimeout(3500)
  await shot('1-history')
  await T('case-next').click()
  for (const b of await page.locator('[data-testid^="test-"]').all()) await b.click()
  await page.waitForTimeout(2500)
  await shot('2-exam')
  await T('case-next').click()
  let n = 3
  let guard = 0
  while (guard++ < 60) {
    const phase = (await T('case-panel').count()) ? await T('case-panel').getAttribute('data-phase') : 'report'
    if (phase === 'report') break
    if (phase === 'work') {
      await page.waitForTimeout(1200)
      const title = await T('case-how').innerText()
      await workStep(page, async () => shot(`${n++}-work`))
      // a slow machine needs a while to show the result of the step
      const moved = await page
        .waitForFunction((t) => document.querySelector('[data-testid="case-panel"]')?.getAttribute('data-phase') !== 'work' || document.querySelector('[data-testid="case-how"]')?.textContent !== t, title, { timeout: 30000 })
        .then(() => true, () => false)
      if (!moved) {
        check(`${id}: the step "${title}" can be finished`, false)
        break
      }
      if (stopAt && n > Number(stopAt)) break
      continue
    }
    const right = page.locator('[data-right="true"]:not([disabled])')
    if (await right.count()) await right.first().click()
    if (phase === 'pick' && guard < 8) {
      await page.waitForTimeout(700)
      await shot(`${n++}-tray`)
    }
    await T('case-next').click()
    await page.waitForTimeout(200)
  }
  if (!stopAt) {
    await T('case-total').waitFor({ timeout: 20000 }).catch(() => {})
    await shot('9-report')
    const total = Number(await T('case-total').innerText().catch(() => '0'))
    check(`${id}: treated to the end, with a good mark`, total >= 85, String(total))
    await T('case-close').click().catch(() => {})
    const done = await page.waitForFunction(() => /marked present/.test(document.querySelector('[data-testid="toast"]')?.textContent ?? ''), null, { timeout: 30000 }).then(() => true, () => false)
    check(`${id}: the session is written down`, done)
  }
  check(`${id}: no errors`, errors.length === 0, errors.join(' | '))
  await context.close()
}
await browser.close()
process.exit(failed ? 1 : 0)

/** Finds the rings by asking the page (window.__sites, written by the mouth view for tests) and works on them. */
async function workStep(page, shot) {
  const T = (t) => page.getByTestId(t)
  let pictured = false
  for (let i = 0; i < 60; i++) {
    const s = await page.evaluate(() => window.__mouth?.() ?? null)
    if (!s || !s.open.length) return
    const p = s.open[0]
    const x = ((p.x + 1) / 2) * W
    const y = ((1 - p.y) / 2) * H
    await page.mouse.move(x, y)
    await page.mouse.down()
    if (s.kind === 'hold') {
      let full = false
      for (let k = 0; k < 400; k++) {
        const g = parseFloat(await T('case-gauge').innerText().catch(() => '0'))
        if (g >= s.from + (s.to - s.from) * 0.15) {
          full = true
          break
        }
        // the picture was still moving when the finger came down: once more
        if (k > 120 && g === 0) break
        await page.waitForTimeout(25)
      }
      if (!pictured) await shot()
      pictured = true
      await page.mouse.up()
      await page.waitForTimeout(1800)
      if (full) return
      continue
    }
    for (let k = 0; k < 80; k++) {
      await page.mouse.move(x + 5 * Math.cos(k), y + 5 * Math.sin(k))
      await page.waitForTimeout(60)
      if (k === 6 && !pictured) {
        await shot()
        pictured = true
      }
      const now = await page.evaluate(() => window.__mouth?.() ?? null)
      if (!now || now.open[0]?.site !== p.site) break
    }
    await page.mouse.up()
    await page.waitForTimeout(80)
  }
  await page.waitForTimeout(1600)
}
