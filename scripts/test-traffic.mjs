// The other cars and the people on foot (src/traffic): an hour of driving without accidents, and room for them everywhere. Plain Node.
import { driveCars, makeCars, makeWalkers, walk } from '../src/traffic/traffic.ts'
import { WORLD_COLLIDERS } from '../src/streets/routeLayout.ts'
import { pointBlocked } from '../src/controls/movement.ts'

let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}
const hit = (x, z, r) => WORLD_COLLIDERS.find((c) => pointBlocked(x, z, 0.5, c, r))

{
  const cars = makeCars()
  let closest = Infinity
  let wall = null
  const gone = cars.map(() => 0)
  const seen = new Set()
  for (let t = 0; t < 3600; t += 0.05) {
    const before = cars.map((c) => [c.x, c.z])
    driveCars(cars, [], 0.05)
    cars.forEach((c, i) => {
      gone[i] += Math.hypot(c.x - before[i][0], c.z - before[i][1])
      const key = `${Math.round(c.x)},${Math.round(c.z)}`
      if (!seen.has(key)) {
        seen.add(key)
        const f = [Math.sin(c.heading), Math.cos(c.heading)]
        for (const k of [-1.2, 0, 1.2]) wall ??= hit(c.x + f[0] * k, c.z + f[1] * k, 0.8) && `${c.x.toFixed(1)}, ${c.z.toFixed(1)}`
      }
    })
    for (let i = 0; i < cars.length; i++) for (let j = 0; j < i; j++) closest = Math.min(closest, Math.hypot(cars[i].x - cars[j].x, cars[i].z - cars[j].z))
  }
  check('an hour of traffic: no car ever touches another', closest > 2.2, `${closest.toFixed(1)} m between two middles`)
  check('nor a wall, a lamp or a palm', !wall, wall ?? '')
  check('and every one keeps moving (over 15 km)', Math.min(...gone) > 15000, `${(Math.min(...gone) / 1000).toFixed(1)} km`)
}
{
  const cars = makeCars()
  const you = { x: 83.4, z: -120, r: 0.4 }
  let nearest = Infinity
  for (let t = 0; t < 120; t += 0.05) {
    driveCars(cars, [you], 0.05)
    for (const c of cars) nearest = Math.min(nearest, Math.hypot(c.x - you.x, c.z - you.z))
  }
  check('they stop for someone who stands on the road', nearest > 2.4, `${nearest.toFixed(1)} m`)
}
{
  const cars = makeCars()
  const parked = [-1, 0, 1].map((k) => ({ x: 83.4, z: -120 + k, r: 0.85, parked: true }))
  let nearest = Infinity
  const start = cars.map((c) => c.s)
  let passed = 0
  for (let t = 0; t < 400; t += 0.05) {
    const was = cars.map((c) => c.z)
    driveCars(cars, parked, 0.05)
    cars.forEach((c, i) => {
      if (Math.abs(c.x - 83.4) < 6 && was[i] > -130 && c.z <= -130) passed++
      nearest = Math.min(nearest, ...parked.map((p) => Math.hypot(c.x - p.x, c.z - p.z)))
    })
  }
  check('they go round a car left on the road', passed >= 5 && nearest > 1.5 && start.length > 0, `${passed} passed, ${nearest.toFixed(1)} m`)
}
{
  const ws = makeWalkers()
  let bad = null
  let far = ws.map(() => 0)
  for (let t = 0; t < 900; t += 0.05) {
    const b = ws.map((w) => [w.x, w.z])
    walk(ws, { x: 0, z: -5 }, 0.05)
    ws.forEach((w, i) => {
      far[i] += Math.hypot(w.x - b[i][0], w.z - b[i][1])
      const c = hit(w.x, w.z, 0.22)
      if (c) bad ??= `${w.look} ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`
    })
  }
  check('the people on foot have a free way', !bad, bad ?? '')
  check('and they walk', Math.min(...far) > 500, Math.min(...far).toFixed(0))
}
console.log(failed ? `\n${failed} traffic checks FAILED` : '\nAll traffic checks passed.')
process.exit(failed ? 1 : 0)
