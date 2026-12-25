// Plays a whole day in the browser with jumps between the places (evening at home, sleep, the next morning, a lecture with its quiz):
//   node scripts/play-week.mjs outDir      (serve the build first)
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
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)))
page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)))
const T = (t) => page.getByTestId(t)
const shot = (n) => page.screenshot({ path: `${out}/w-${n}.png`, timeout: 60000 })
const click = (t) => T(t).first().click({ timeout: 200000 }).then(() => true, () => false)
const go = async (x, z, heading) => {
  await page.evaluate(([a, b, c]) => window.__life.order.give({ at: { x: a, z: b, heading: c } }), [x, z, heading])
  await page.waitForTimeout(2500)
}
const at = (m) => page.evaluate((v) => window.__life.routine.getState().advanceTo(v), m)
const life = () => page.evaluate(() => { const l = window.__life; const { needs, money, did, bag, week, quizzes } = l.life.getState(); return { needs, money, did, bag, week, quizzes, day: l.academic.getState().day, now: l.routine.getState().routine.minutes } })
/** Answers the quiz on the screen, always right, and closes it. */
const quiz = async (n) => {
  for (let i = 0; i < n; i++) {
    await page.locator('[data-testid="quiz-option"][data-right="true"]').click({ timeout: 200000 })
    await click('quiz-next')
  }
  const score = await T('quiz-score').innerText()
  await click('quiz-end')
  return score
}
try {
  await page.goto(`${URL}?routine=done&day=thu&at=65.2,14.6,-90`)
  await page.getByRole('button', { name: /New Game/ }).click()
  await T('btn-interact').waitFor({ timeout: 200000 })
  await at(17 * 60)
  await click('btn-interact')
  check('the grocery opens and sells', (await click('buy-groceries')) && (await life()).bag.includes('groceries') && (await life()).money === 33500, JSON.stringify((await life()).money))
  await shot('1-shop')
  await click('shop-close')

  await go(4.86, -7.66, Math.PI)
  await at(18 * 60)
  await click('btn-interact')
  await page.waitForFunction(() => window.__life.life.getState().did.includes('dinner'), null, { timeout: 420000 })
  check('dinner with the groceries fills her', (await life()).needs.food > 90, String((await life()).needs.food))

  await go(2.52, -7.62, Math.PI)
  await click('btn-interact')
  await T('quiz').waitFor({ timeout: 420000 })
  await shot('2-study')
  check('she studies: five questions', (await quiz(5)) === '5 of 5')

  await go(1.25, -2.4, Math.PI / 2)
  await click('btn-interact')
  await page.waitForTimeout(5000)
  await shot('3-sofa')
  await page.waitForFunction(() => window.__life.life.getState().did.some((d) => d.startsWith('sofa')), null, { timeout: 120000 })

  await go(4.72, -4.45, -Math.PI / 2)
  await click('btn-interact')
  await T('wake').waitFor({ timeout: 120000 })
  await page.waitForTimeout(1500)
  await shot('4-night')
  await click('wake')
  let s = await life()
  check('she wakes on Friday at 06:30, rested, with new needs', s.day === 'fri' && s.now === 390 && s.needs.energy > 95 && s.did.length === 0, JSON.stringify(s))
  await page.waitForTimeout(3000)
  await shot('5-friday')
  check('on Friday the morning has three steps, no coat and no notebook', (await T('routine-step-dress').count()) === 0 && (await T('routine-step-pack').count()) === 0 && (await T('routine-step-eat').count()) === 1)

  // on to Saturday, straight from the bed
  await page.evaluate(() => window.__life.routine.getState().skipToDoor())
  await at(19 * 60)
  await click('btn-interact')
  await T('wake').waitFor({ timeout: 120000 })
  await page.waitForTimeout(1500)
  await click('wake')
  s = await life()
  check('Saturday of week 2 brings the allowance', s.day === 'sat' && s.week === 2 && s.money === 33500 + 40000, JSON.stringify(s))

  // the first lecture with its quiz
  await page.evaluate(() => window.__life.routine.getState().skipToDoor())
  await at(8 * 60)
  await go(-176.7, -484.42, 0)
  const seat = await page.evaluate(() => document.querySelector('[data-testid="btn-interact"]')?.textContent ?? '')
  if (!/Attend/.test(seat)) check('the seat offers the lecture', false, seat)
  await click('btn-interact')
  await T('quiz').waitFor({ timeout: 240000 })
  check('after the lecture three questions wait', (await quiz(3)) === '3 of 3')
  await click('btn-phone')
  await click('phone-grades')
  await page.waitForTimeout(500)
  await shot('6-grades')
  check('the grade book has the lecture and the quiz', /Periodontology 1\s*1 of 2|Periodontology 1/.test(await T('grades').innerText()) && (await life()).quizzes.length === 1)
  await click('phone-close')

  // a talk in the courtyard and a sandwich
  await go(-163.7, -502.05, Math.PI)
  await click('btn-interact')
  await T('say-0').waitFor({ timeout: 60000 })
  await shot('7-talk')
  await click('say-0')
  await click('talk-close')
  await at(12 * 60)
  await go(-170.1, -519.35, Math.PI)
  await click('btn-interact')
  await click('buy-sandwich')
  await shot('8-kiosk')
  await click('shop-close')
  s = await life()
  check('the day list knows about the friend and the lunch', s.did.includes('friend') && s.did.includes('lunch'), s.did.join())
} catch (e) {
  check('the walk through the days finished', false, String(e.message).split('\n')[0])
  await shot('failed').catch(() => {})
}
check('no errors', errors.length === 0, errors.join(' | '))
await browser.close()
process.exit(failed ? 1 : 0)
