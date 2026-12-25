// A whole Saturday in the browser, from waking up to the next morning, doing nothing but what the task card says: at every step she is put
// where the card's ring is (the drives are jumps), the button is pressed, and the card must move on.   node scripts/play-day.mjs outDir   (serve the build first)
import fs from 'node:fs'
import { chromium } from 'playwright-core'

const out = process.argv[2] ?? 'smoke-output'
fs.mkdirSync(out, { recursive: true })
const URL = process.env.SMOKE_URL ?? 'http://127.0.0.1:4173/'
let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const page = await (await browser.newContext({ viewport: { width: 640, height: 300 } })).newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)))
page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)))
const T = (t) => page.getByTestId(t)
const now = () => page.evaluate(() => { const { now, way } = window.__task.getState(); return now && { ...now, left: way?.length ?? null } })
const give = (o) => page.evaluate((v) => window.__life.order.give(v), o)
const until = (id, ms = 240000) => page.waitForFunction((v) => window.__task.getState().now?.id !== v, id, { timeout: ms })
const seen = []
try {
  await page.goto(`${URL}?wake=1&day=sat&traffic=off&quiz=off`)
  await page.getByRole('button', { name: /New Game/ }).click()
  await T('waking').waitFor({ timeout: 60000 })
  check('the day starts with her asleep, without buttons', (await T('btn-run').count()) === 0)
  await T('wake-title').waitFor({ timeout: 240000 })
  check('then the words come', /Help Shahd through her day/.test(await T('wake-title').innerText()))
  await T('waking').click()
  await T('routine-hud').waitFor({ timeout: 60000 })

  for (let k = 0; k < 40; k++) {
    await page.waitForFunction(() => window.__task.getState().now, null, { timeout: 60000 })
    const o = await now()
    seen.push(o.id)
    const card = await T('task-text').innerText()
    if (card !== o.text) check(`the card says "${o.text}"`, false, card)
    if (['brush', 'car', 'class-sat-perio1', 'shop-kiosk', 'talk-friend', 'study', 'bed'].includes(o.id)) await page.screenshot({ path: `${out}/d-${k}-${o.id}.png`, timeout: 60000 })
    if (o.id === 'drive') await give({ at: { x: -151, z: -446, heading: Math.PI }, car: { x: -153, z: -446, heading: 0 } })
    if (o.id === 'home') {
      await give({ at: { x: 2.5, z: 2.4, heading: Math.PI }, car: { x: 9, z: 9.45, heading: Math.PI / 2 } })
    } else if (o.id !== 'drive') {
      await give({ at: { x: o.stand.x, z: o.stand.z, heading: Math.PI } })
      if (o.id !== 'enter') {
        await page.waitForTimeout(700)
        await T('btn-interact').click({ timeout: 90000 })
      }
      if (o.id === 'shop-kiosk') {
        await T('buy-sandwich').click({ timeout: 60000 })
        await T('shop-close').click()
      }
      if (o.id === 'talk-friend') {
        await T('say-0').click({ timeout: 60000 })
        await T('talk-close').click()
      }
      if (o.id === 'study') {
        await T('quiz').waitFor({ timeout: 240000 })
        for (let i = 0; i < 5; i++) {
          await page.locator('[data-testid="quiz-option"][data-right="true"]').click({ timeout: 60000 })
          await T('quiz-next').click()
        }
        await T('quiz-end').click()
      }
    }
    if (o.id === 'bed') {
      await T('wake').click({ timeout: 240000 })
      break
    }
    await until(o.id)
  }
  check('one thing after the other, the whole day', seen.join() === 'brush,eat,dress,mirror,pack,door,car,drive,enter,class-sat-perio1,class-sat-fixedpros3,shop-kiosk,talk-friend,car,home,study,sofa,dinner,sofa,bed', seen.join(' › '))
  await T('waking').waitFor({ timeout: 60000 })
  await page.waitForTimeout(1500)
  await T('waking').click()
  await T('wake-title').waitFor({ timeout: 60000 })
  await T('waking').click()
  await page.waitForFunction(() => window.__task.getState().now?.id === 'brush', null, { timeout: 60000 })
  const d = await page.evaluate(() => ({ day: window.__life.academic.getState().day, t: window.__life.routine.getState().routine.minutes }))
  check('and she wakes on Sunday, at the basin again', d.day === 'sun' && d.t === 390, JSON.stringify(d))
} catch (e) {
  check('the day finished', false, `${seen.join(' › ')} !! ${String(e.message).split('\n')[0]}`)
  await page.screenshot({ path: `${out}/d-failed.png`, timeout: 60000 }).catch(() => {})
}
check('no errors', errors.length === 0, errors.join(' | '))
await browser.close()
process.exit(failed ? 1 : 0)
