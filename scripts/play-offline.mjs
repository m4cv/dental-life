// The copy on the phone: after one complete visit the game must open and play while the site cannot be reached at all.
//   node scripts/play-offline.mjs outDir   (after npm run build; KEY=… opens it with the private link)
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright-core'

const out = process.argv[2] ?? 'smoke-output'
fs.mkdirSync(out, { recursive: true })
const HASH = process.env.KEY ? `#k=${process.env.KEY}` : ''
let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}
const site = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-'))
fs.cpSync('dist', path.join(site, 'dental-life'), { recursive: true })
const root = path.join(site, 'dental-life')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
let mode = 'good'
let asked = []
const sockets = new Set()
const server = http.createServer((req, res) => {
  const name = new globalThis.URL(req.url, 'http://x').pathname
  asked.push(name)
  // a blocked site: no answer, no refusal, nothing
  if (mode === 'blocked' || (mode === 'half' && /GameScreen|people/.test(name))) return
  const file = path.join(site, name.endsWith('/') ? `${name}index.html` : name)
  if (!fs.existsSync(file)) return void res.writeHead(404).end()
  const data = fs.readFileSync(file)
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-length': data.length, 'cache-control': 'max-age=600' })
  res.end(data)
})
server.on('connection', (s) => {
  sockets.add(s)
  s.on('close', () => sockets.delete(s))
})
await new Promise((r) => server.listen(4198, r))
const block = () => {
  mode = 'blocked'
  for (const s of sockets) s.destroy()
}
const unblock = () => {
  for (const s of sockets) s.destroy()
  mode = 'good'
}
const URL = 'http://127.0.0.1:4198/dental-life/'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-blink-features=AutomationControlled'],
})
const context = () => browser.newContext({ viewport: { width: 844, height: 345 }, hasTouch: true, isMobile: true })
const state = (p) => p.evaluate(() => window.__offline.getState())
const ready = (p, want = 'ready') => p.waitForFunction((w) => window.__offline.getState().state === w, want, { timeout: 120000 }).then(() => true, () => false)
const errors = []
const open = async (c) => {
  const p = await c.newPage()
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
  // the browser's own memory of files must not help: only the copy counts
  await (await c.newCDPSession(p)).send('Network.clearBrowserCache')
  asked = []
  const t = Date.now()
  await p.goto(URL + HASH, { timeout: 30000, waitUntil: 'commit' })
  await p.getByTestId('gift-open').waitFor({ timeout: 30000 })
  return { p, ms: Date.now() - t }
}
try {
  const c = await context()
  let { p } = await open(c)
  await p.screenshot({ path: `${out}/o-1-gift.png` })
  check('the first visit saves the whole game while the gift is on the screen', await ready(p), JSON.stringify(await state(p)))
  await p.waitForTimeout(800)
  await p.screenshot({ path: `${out}/o-2-saved.png` })
  await p.close()

  block()
  let r = await open(c)
  p = r.p
  check('the site is blocked: the gift opens all the same, at once', r.ms < 8000, `${r.ms} ms`)
  if (HASH) check('with the picture in it', await p.waitForFunction(() => document.querySelector('[data-testid=gift]')?.dataset.picture === 'shown', null, { timeout: 20000 }).then(() => true, () => false))
  await p.getByTestId('gift-open').tap()
  await p.waitForTimeout(2500)
  await p.getByTestId('gift-start').tap()
  await p.waitForTimeout(500)
  await p.screenshot({ path: `${out}/o-3-menu.png` })
  await p.getByRole('button', { name: 'New Game' }).tap()
  await p.getByTestId('waking').waitFor({ timeout: 60000 })
  await p.waitForFunction(() => { const d = window.__downloads.getState().done; return d.player === 1 && d.people === 1 && d.walkers === 1 }, null, { timeout: 60000 })
  await p.getByTestId('wake-title').waitFor({ timeout: 240000 })
  await p.touchscreen.tap(420, 170)
  await p.getByTestId('task-text').waitFor({ timeout: 60000 })
  await p.waitForTimeout(3000)
  await p.screenshot({ path: `${out}/o-4-game.png` })
  check('and the game plays: she wakes up and has her first task', /Brush/.test(await p.getByTestId('task-text').innerText()) && (await p.getByRole('alert').count()) === 0)
  check('nothing but the search for a newer version was asked of the site', asked.every((a) => /offline\.json|sw\.js/.test(a)), asked.join())
  await p.close()

  // a new version comes out
  unblock()
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<title>Dental Life</title>', '<title>Dental Life 2</title>')
  fs.writeFileSync(path.join(root, 'index.html'), html)
  const list = JSON.parse(fs.readFileSync(path.join(root, 'offline.json'), 'utf8'))
  Object.assign(list.files.find((f) => f.path === 'index.html'), { size: Buffer.byteLength(html), hash: createHash('sha256').update(html).digest('hex') })
  list.version = 'second'
  fs.writeFileSync(path.join(root, 'offline.json'), JSON.stringify(list))
  p = (await open(c)).p
  check('with the internet back it opens the copy and finds the new version', (await p.title()) === 'Dental Life' && (await ready(p, 'update')))
  await p.screenshot({ path: `${out}/o-5-update.png` })
  check('only what is new was fetched', !asked.some((a) => /\.bin|GameScreen/.test(a)), asked.join())
  await p.close()
  block()
  p = (await open(c)).p
  check('the next opening is the new version, blocked or not', (await p.title()) === 'Dental Life 2')
  unblock()
  await p.reload()
  await ready(p)
  await p.waitForTimeout(1500)
  check('and the old copy is gone', (await p.evaluate(() => caches.keys())).filter((k) => k.startsWith('dental-life-app-')).join() === 'dental-life-app-second', String(await p.evaluate(() => caches.keys())))
  await c.close()

  // the way through is lost in the middle of the first visit
  const d = await context()
  mode = 'half'
  p = (await open(d)).p
  await p.waitForTimeout(6000)
  check('a visit cut short does not claim to be complete', (await state(p)).state === 'saving' && !(await p.evaluate(async () => (await (await caches.open('dental-life-state')).keys()).length)))
  await p.close()
  for (const s of sockets) s.destroy()
  mode = 'good'
  p = (await open(d)).p
  check('the next visit completes it', await ready(p), JSON.stringify(await state(p)))
  check('without fetching her model again', !asked.some((a) => /player/.test(a)), asked.join())
  await d.close()
} catch (e) {
  check('the test finished', false, String(e.message).split('\n')[0])
}
check('no errors', errors.length === 0, errors.join(' | '))
await browser.close()
for (const s of sockets) s.destroy()
server.close()
fs.rmSync(site, { recursive: true, force: true })
process.exit(failed ? 1 : 0)
