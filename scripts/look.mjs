// Pictures of chosen places, for checking the look by eye: node scripts/look.mjs outDir name:query[:swipePx[:testid,testid]] …
// Serve the build first (npx vite preview --port 4173). The HUD is hidden with HUD=0.
import fs from 'node:fs'
import { chromium } from 'playwright-core'

const [out, ...views] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const URL = process.env.SMOKE_URL ?? 'http://127.0.0.1:4173/'
const [W, H] = (process.env.SIZE ?? '844x390').split('x').map(Number)
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
for (const v of views) {
  const [name, query, swipe, taps] = v.split(':')
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  page.on('console', (m) => m.type() === 'error' && console.log(name, 'console error:', m.text().slice(0, 300)))
  page.on('pageerror', (e) => console.log(name, 'pageerror:', e.message.slice(0, 300)))
  const t0 = Date.now()
  await page.goto(`${URL}?${query}`)
  await page.getByRole('button', { name: 'New Game' }).tap()
  await page.locator('canvas').waitFor({ timeout: 60000 })
  await page.waitForTimeout(Number(process.env.WAIT ?? 7000))
  for (const id of (taps ?? '').split(',').filter(Boolean)) await page.getByTestId(id).tap()
  if (taps) await page.waitForTimeout(5000)
  if (swipe) {
    const cdp = await context.newCDPSession(page)
    const t = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts })
    const p = (x) => [{ x, y: 150, id: 1, radiusX: 4, radiusY: 4, force: 1 }]
    let left = Number(swipe)
    while (Math.abs(left) > 1) {
      const step = Math.max(-240, Math.min(240, left))
      await t('touchStart', p(620 - step / 2))
      for (let i = 1; i <= 4; i++) await t('touchMove', p(620 - step / 2 + (step * i) / 4))
      await t('touchEnd', [])
      left -= step
    }
    await page.waitForTimeout(4000)
  }
  if (process.env.HUD === '0') await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)){visibility:hidden!important} canvas{visibility:visible!important}' })
  await page.screenshot({ path: `${out}/${name}.png`, timeout: 60000 })
  console.log(name, ((Date.now() - t0) / 1000).toFixed(1) + 's')
  await context.close()
}
await browser.close()
