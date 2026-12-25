// The saved game and the map in the browser: play, leave, close the page, go on where she was.   node scripts/play-save.mjs outDir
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
const context = await browser.newContext({ viewport: { width: 844, height: 390 } })
const errors = []
const open = async (q = '') => {
  const p = await context.newPage()
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)))
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)))
  await p.goto(URL + q)
  return p
}
const state = (p) => p.evaluate(() => { const l = window.__life; const s = l.life.getState(); return { day: l.academic.getState().day, now: Math.round(l.routine.getState().routine.minutes), door: l.routine.getState().routine.doorOpen, money: s.money, week: s.week } })
const shot = (p, n) => p.screenshot({ path: `${out}/s-${n}.png`, timeout: 120000 })
try {
  let p = await open()
  check('a first visit has no Continue', (await p.getByTestId('btn-continue').count()) === 0)
  await p.getByTestId('day-tue').click()
  await p.getByRole('button', { name: 'New Game' }).click()
  await p.waitForFunction(() => !!window.__life?.life.getState().on, null, { timeout: 60000 })
  await p.waitForTimeout(4000)
  await p.evaluate(() => { const l = window.__life; l.routine.getState().skipToDoor(); l.routine.getState().advanceTo(745); l.life.setState({ money: 12345 }); l.order.give({ at: { x: 66, z: 0, heading: 0 }, car: { x: 72, z: -12, heading: 0 } }) })
  await p.waitForTimeout(6000)
  await p.getByTestId('btn-phone').click()
  await p.getByTestId('phone-map').click()
  await p.getByTestId('goal-market').click()
  await p.waitForTimeout(800)
  await shot(p, '1-map')
  await p.getByTestId('phone-close').click()
  await p.waitForTimeout(1500)
  await shot(p, '2-guided')
  const left = Number(await p.getByTestId('goal-hud').getAttribute('data-remaining'))
  check('the card guides to the grocery', left > 8 && left < 30, String(left))
  await p.evaluate(() => window.__life.order.give({ at: { x: 66, z: 13, heading: 0 } }))
  await p.waitForFunction(() => !document.querySelector('[data-testid="goal-hud"]'), null, { timeout: 30000 })
  check('and it goes away on arrival', true)
  const before = await state(p)
  await p.getByRole('button', { name: 'Back to main menu' }).click()
  await p.getByTestId('btn-continue').waitFor({ timeout: 20000 })
  await shot(p, '3-menu')
  check('the menu offers to go on, with day and time', /Week 1 · Tuesday 1[23]:/.test(await p.getByTestId('btn-continue').innerText()), await p.getByTestId('btn-continue').innerText())
  await p.close()

  p = await open()
  await p.getByTestId('btn-continue').click()
  await p.waitForFunction(() => !!window.__life?.life.getState().on, null, { timeout: 60000 })
  await p.waitForTimeout(6000)
  const after = await state(p)
  check('after closing the page everything is as it was', JSON.stringify(after) === JSON.stringify(before), `${JSON.stringify(before)} → ${JSON.stringify(after)}`)
  const at = await p.getByTestId('player-debug').innerText()
  check('she stands where she stood', /x 66\.\d z 1[23]\.\d/.test(at), at.replace(/\s+/g, ' '))
  const car = await p.evaluate(() => window.__life.order.car)
  check('and so does the car', Math.abs(car.x - 72) < 0.5 && Math.abs(car.z + 12) < 0.5, JSON.stringify(car))
  await shot(p, '4-continued')
  await p.close()

  p = await open()
  await p.evaluate(() => localStorage.setItem('dental-life.save', '{"v":1,"day":"mon"}'))
  await p.reload()
  await p.getByRole('button', { name: 'New Game' }).waitFor()
  check('a damaged save is ignored', (await p.getByTestId('btn-continue').count()) === 0)
  await p.close()
} catch (e) {
  check('the walk finished', false, String(e.message).split('\n')[0])
}
check('no errors', errors.length === 0, errors.join(' | '))
await browser.close()
process.exit(failed ? 1 : 0)
