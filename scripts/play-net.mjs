// The game on a bad connection: a server that breaks off, stands still, or has lost the packed models. Serves dist/ itself.
//   node scripts/play-net.mjs outDir   (after npm run build)
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { chromium } from 'playwright-core'

const out = process.argv[2] ?? 'smoke-output'
fs.mkdirSync(out, { recursive: true })
let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
let mode = 'good'
let ranges = true
let log = []
const server = http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const file = path.join('dist', name === '/' ? 'index.html' : name)
  const model = /\.(bin|glb)$/.test(name) && !/sealed/.test(name)
  if (!fs.existsSync(file) || (mode === 'lost' && /(player|people|walkers).*\.bin$/.test(name))) return res.writeHead(404).end()
  const data = fs.readFileSync(file)
  const from = ranges ? Number(/bytes=(\d+)-/.exec(req.headers.range ?? '')?.[1] ?? 0) : 0
  if (model) log.push({ name: path.basename(name), from })
  res.writeHead(from ? 206 : 200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-length': data.length - from, ...(from ? { 'content-range': `bytes ${from}-${data.length - 1}/${data.length}` } : {}) })
  const tries = log.filter((l) => l.name === path.basename(name)).length
  if (model && mode === 'cut' && tries <= (ranges ? 9 : 3)) {
    // a piece, then the line is dead
    res.write(data.subarray(from, from + (ranges ? 260000 : 500000)))
    return setTimeout(() => res.destroy(), 150)
  }
  if (model && mode === 'still' && tries === 1) return void res.write(data.subarray(from, from + 200000))
  res.end(data.subarray(from))
})
await new Promise((r) => server.listen(4199, r))
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const run = async (name, m, r, page) => {
  mode = m
  ranges = r
  log = []
  const own = !page
  const c = own ? await browser.newContext({ viewport: { width: 844, height: 390 } }) : null
  const p = page ?? (await c.newPage())
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
  await p.goto('http://127.0.0.1:4199/?traffic=on')
  await p.getByRole('button', { name: /New Game/ }).click()
  let weak = false
  let ok = false
  for (let i = 0; i < 400 && !ok; i++) {
    weak ||= (await p.getByTestId('weak-net').count()) > 0
    if (weak && !fs.existsSync(`${out}/net-weak.png`)) await p.screenshot({ path: `${out}/net-weak.png` }).catch(() => {})
    ok = await p.evaluate(() => { const d = window.__downloads?.getState().done; return !!d && d.player === 1 && d.people === 1 && d.walkers === 1 })
    if ((await p.getByRole('alert').count()) > 0) break
    await p.waitForTimeout(250)
  }
  const hud = await p.getByTestId('task-text').waitFor({ timeout: 60000 }).then(() => true, () => false)
  await p.waitForTimeout(3000)
  check(name, ok && hud && errors.length === 0 && (await p.getByRole('alert').count()) === 0, `${log.length} requests, ${log.filter((l) => l.from > 0).length} went on where they stopped${weak ? ', the note was shown' : ''} ${errors.join(' | ')}`)
  return { p, c }
}
const first = await run('a good connection: everything arrives', 'good', true)
const n = log.length
check('each model is fetched once', n === 3, log.map((l) => l.name).join())
await run('the second visit takes the models from the phone', 'good', true, first.p)
check('without asking the server', log.length === 0, log.map((l) => l.name).join())
await first.c.close()
const cut = await run('the line breaks again and again: it goes on where it stopped', 'cut', true)
check('and no byte is fetched twice', log.filter((l) => /player/.test(l.name)).every((l, i, a) => i === 0 || l.from > a[i - 1].from), JSON.stringify(log.slice(0, 5)))
await cut.c.close()
await (await run('a server that cannot go on: it starts again until it works', 'cut', false)).c.close()
await (await run('a download that stands still is started again', 'still', true)).c.close()
await (await run('the packed models are gone (an update came): the plain ones are used', 'lost', true)).c.close()
await browser.close()
server.close()
process.exit(failed ? 1 : 0)
