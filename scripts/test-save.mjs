// The saved game (src/save/save.ts) and the way to the places of the map (src/map/places.ts). Plain Node.
import { SAVE_VERSION, describeSave, parseSave } from '../src/save/save.ts'
import { MAP_PLACES, lineTo, wayTo } from '../src/map/places.ts'

let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}
const good = {
  v: SAVE_VERSION, savedAt: 1766620800000, day: 'mon', routine: { done: ['brush', 'eat'], minutes: 620, doorOpen: false }, record: { 'mon-ortho1': 'present' }, arrivedAt: 439, enteredAt: null, prep: ['wash'],
  cases: [{ caseId: 'op-class2', sessionId: 'sun-opdent4', total: 88 }],
  life: { week: 2, needs: { food: 40, energy: 80, mood: 70 }, money: 32000, did: ['lunch'], bag: ['cards'], knowledge: { endo3: 12 }, quizzes: [{ subject: 'endo3', right: 2, of: 3, kind: 'quiz' }], attended: { '1:sun-endo3': 'absent' }, turn: 4 },
  player: { x: 2, z: -3, heading: 1 }, car: { x: 9, z: 9.45, heading: 1.57 }, driving: false,
}
const text = JSON.stringify(good)
check('a good save comes back unchanged', JSON.stringify(parseSave(text)) === text)
check('the menu line says when and where', describeSave(good) === 'Week 2 · Monday 10:20', describeSave(good))
check('nothing, rubbish and half a text give no save', [null, '', '{', 'null', '[]', '42', text.slice(0, 80)].every((t) => parseSave(t) === null))
const broken = [
  ['another version', { v: 99 }], ['an unknown day', { day: 'xyz' }], ['a clock without a number', { routine: { ...good.routine, minutes: 'late' } }], ['an unknown morning step', { routine: { ...good.routine, done: ['dance'] } }],
  ['an unknown lecture', { record: { 'mon-magic': 'present' } }], ['needs over 100', { life: { ...good.life, needs: { food: 400, energy: 1, mood: 1 } } }], ['negative money', { life: { ...good.life, money: -5 } }],
  ['a patient who does not exist', { cases: [{ caseId: 'nobody', sessionId: 'x', total: 5 }] }], ['a place outside the world', { player: { x: 1e9, z: 0, heading: 0 } }], ['no car', { car: undefined }], ['more right answers than questions', { life: { ...good.life, quizzes: [{ subject: 'endo3', right: 5, of: 3 }] } }],
]
for (const [name, change] of broken) check(`refused: ${name}`, parseSave(JSON.stringify({ ...good, ...change })) === null)

for (const p of MAP_PLACES)
  for (const q of MAP_PLACES) {
    if (p === q) continue
    let { x, z } = p
    let n = 0
    for (; n < 2500 && Math.hypot(q.x - x, q.z - z) > 6; n++) {
      const { aim } = wayTo(x, z, q)
      const d = Math.hypot(aim.x - x, aim.z - z) || 1
      x += (aim.x - x) / d
      z += (aim.z - z) / d
    }
    if (n >= 2500) check(`the arrow leads from ${p.name} to ${q.name}`, false)
  }
check('the arrow leads from every place of the map to every other', failed === 0)
check('the line on the map begins at her and ends at the place', (() => { const l = lineTo(0, 7, MAP_PLACES[1]); return l[0][0] === 0 && l.at(-1)[0] === MAP_PLACES[1].x })())

console.log(failed ? `\n${failed} save checks FAILED` : '\nAll save checks passed.')
process.exit(failed ? 1 : 0)
