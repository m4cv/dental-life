// What her hands do in the actions (src/actions/choreo.ts): every action has a script, its steps are in order,
// the things are within her reach, and what she picks up is put back or worn at the end. Plain Node, no browser.
import { anchorAt, sample, scriptOf } from '../src/actions/choreo.ts'
import { SPOTS } from '../src/home/homeLayout.ts'
import { CLINIC_PREP } from '../src/university/uniLayout.ts'

let failed = 0
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` ${extra}`}`)
  if (!ok) failed++
}

const spots = [...SPOTS, ...Object.entries(CLINIC_PREP).map(([id, s]) => ({ id, ...s }))]
check('there are spots at home and in the clinic', spots.length === 9, `found ${spots.length}`)

for (const spot of spots) {
  const s = scriptOf(spot.id)
  check(`${spot.id}: has a script`, !!s)
  if (!s) continue
  const tracks = ['sit', 'lean', 'nod', 'turn', 'mouth', 'water'].map((k) => s[k]).filter(Boolean).map((t) => t.map((k) => k[0]))
  const keys = [s.R, s.L, ...Object.values(s.props ?? {})].filter(Boolean).map((t) => t.map((k) => k.p))
  check(`${spot.id}: steps are in order, between 0 and 1`, [...tracks, ...keys].every((t) => t.every((p, i) => p >= 0 && p <= 1 && (i === 0 || p >= t[i - 1]))))

  // every world point a hand goes to: distance from the shoulder on that side, with the body leaning as it does then
  let far = 0
  for (const [side, hand] of [[-1, s.R], [1, s.L]]) {
    for (const k of hand ?? []) {
      if (!k.at || !('w' in k.at)) continue
      const at = anchorAt(spot, k.p)
      const lean = sample(s.lean, k.p)
      const ahead = 0.021 + Math.sin(lean) * 0.42
      const sin = Math.sin(spot.heading)
      const cos = Math.cos(spot.heading)
      const sx = at.x + cos * side * 0.154 + sin * ahead
      const sz = at.z - sin * side * 0.154 + cos * ahead
      far = Math.max(far, Math.hypot(k.at.w[0] - sx, k.at.w[2] - sz))
    }
  }
  check(`${spot.id}: everything is within her reach`, far < 0.62, `(${far.toFixed(2)} m)`)

  for (const [id, prop] of Object.entries(s.props ?? {})) {
    const end = prop[prop.length - 1].where
    check(`${spot.id}: the ${id} is put back or gone at the end`, end === 'rest' || end === 'gone', String(end))
  }
}

for (const id of ['seat-hall1', 'seat-hall2', 'seat-clinic']) check(`${id}: she writes`, !!scriptOf(id)?.props?.pen && !!scriptOf(id)?.props?.page)

console.log(failed ? `\n${failed} FAILED` : '\nall action checks passed')
process.exit(failed ? 1 : 0)
