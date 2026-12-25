// One thing at a time (src/life/objective): lives a whole week by doing nothing but what the card says, and walks every way it shows.
import { objectiveOf, wayFor, restMinutes, homeTime } from '../src/life/objective.ts'
import { completeStep, initialRoutine, nextStep, openDoor, promptFor, stepsFor, formatClock } from '../src/home/routine.ts'
import { HOME_SPAWN, SPOTS, spotById } from '../src/home/homeLayout.ts'
import { LIFE_SPOTS } from '../src/life/places.ts'
import { WORLD_COLLIDERS } from '../src/streets/routeLayout.ts'
import { UNI_COLLIDERS } from '../src/university/uniLayout.ts'
import { pointBlocked } from '../src/controls/movement.ts'
import { nextSession } from '../src/academics/attendance.ts'
import { attendableOn } from '../src/academics/timetable.ts'
import { isClinicSession, nextPrepStep } from '../src/academics/clinic.ts'
import { WEEK } from '../src/life/life.ts'
import { PARKED_CAR } from '../src/vehicle/carLayout.ts'

let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}
const hits = (way) => {
  for (let i = 1; i < way.points.length; i++) {
    const [a, b] = [way.points[i - 1], way.points[i]]
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05)
    for (let s = 0; s <= n; s++) {
      const x = a.x + ((b.x - a.x) * s) / Math.max(1, n)
      const z = a.z + ((b.z - a.z) * s) / Math.max(1, n)
      const c = WORLD_COLLIDERS.find((q) => pointBlocked(x, z, 0, q, 0.12))
      if (c) return `${x.toFixed(2)},${z.toFixed(2)}`
    }
  }
  return null
}
const CAMPUS_CAR = { x: -152, z: -446, heading: 0 }

for (const { id: day } of WEEK) {
  let f = { x: HOME_SPAWN.x, z: HOME_SPAWN.z, driving: false, car: { ...PARKED_CAR }, routine: { ...initialRoutine(), free: day === 'fri' }, day, record: {}, prep: [], did: [], energy: 100, money: 40000 }
  const log = []
  const bad = []
  const later = (m) => (f = { ...f, routine: { ...f.routine, minutes: f.routine.minutes + m } })
  let slept = false
  for (let k = 0; k < 60 && !slept; k++) {
    const o = objectiveOf(f)
    log.push(`${formatClock(f.routine.minutes)} ${o.id}`)
    if (!o.text || !o.where || !o.icon) bad.push(`${o.id} says nothing`)
    if (o.kind === 'task' || o.kind === 'enter') if (!o.pin || !o.stand) bad.push(`${o.id} has no place`)
    if (o.stand && !f.driving) {
      const w = wayFor(f, o)
      if (!w) bad.push(`no way to ${o.id}`)
      else {
        const inTown = o.id === 'shop-market' || (o.id === 'home' && Math.hypot(f.x - 2.5, f.z - 7) > 20)
        const hit = inTown ? null : hits(w)
        if (hit) bad.push(`the way to ${o.id} goes through something at ${hit}`)
      }
      f = { ...f, x: o.stand.x, z: o.stand.z }
    }
    const id = o.id
    if (!f.routine.doorOpen) {
      const p = promptFor(spotById(id), f.routine)
      if (!p?.enabled) bad.push(`no button at ${id}`)
      f = { ...f, routine: id === 'door' ? openDoor(f.routine) : completeStep(f.routine, id) }
    } else if (id === 'car') f = { ...f, driving: true, x: f.car.x, z: f.car.z }
    else if (id === 'drive') { later(21); f = { ...f, x: -160, z: -452 } }
    else if (id === 'park') f = { ...f, driving: false, car: CAMPUS_CAR, x: -153.6, z: -446 }
    else if (id === 'enter') later(1)
    else if (id.startsWith('prep-')) f = { ...f, prep: [...f.prep, id.slice(5)] }
    else if (id.startsWith('class-')) {
      const s = nextSession(day, f.routine.minutes, f.record)
      if (isClinicSession(s) && nextPrepStep(f.prep)) bad.push('clinic without gloves')
      f = { ...f, prep: [], record: { ...f.record, [s.id]: 'present' }, routine: { ...f.routine, minutes: s.end } }
    } else if (id === 'shop-kiosk') { later(12); f = { ...f, did: [...f.did, 'lunch'] } }
    else if (id === 'talk-friend') { later(4); f = { ...f, did: [...f.did, 'talk-friend', 'friend'] } }
    else if (id === 'shop-market') { later(10); f = { ...f, did: [...f.did, 'out'] } }
    else if (id === 'home') { later(f.driving ? 21 : 2); f = { ...f, driving: false, car: { ...PARKED_CAR }, x: 2.5, z: 2.4 } }
    else if (id === 'study') { if (!homeTime(f)) bad.push('study is not offered yet'); later(90); f = { ...f, did: [...f.did, `study-${f.did.length}`, 'study'] } }
    else if (id === 'sofa') { const m = restMinutes(f.did, f.routine.minutes); later(m); f = { ...f, did: [...f.did, `sofa-${f.did.length}`] } }
    else if (id === 'dinner') { later(30); f = { ...f, did: [...f.did, 'dinner'] } }
    else if (id === 'bed') { if (f.routine.minutes < 18 * 60) bad.push('bed is too early'); slept = true }
    else bad.push(`unknown ${id}`)
  }
  const ids = log.map((l) => l.split(' ')[1])
  const classes = attendableOn(day).length
  check(`${day}: she gets to bed doing only what the card says`, slept && bad.length === 0, `${log.join(' › ')}${bad.length ? ` !! ${bad.join('; ')}` : ''}`)
  check(`${day}: every class, lunch, a friend, study and dinner are in it, nothing twice in a row`, ids.filter((i) => i.startsWith('class-')).length === classes && (day === 'fri' ? ids.includes('shop-market') : ids.includes('shop-kiosk') && ids.includes('talk-friend')) && ids.includes('study') && ids.includes('dinner') && ids.every((v, i) => v !== ids[i - 1]))
}
{
  let r = initialRoutine()
  check('the morning starts at the basin', nextStep(r).id === 'brush' && objectiveOf({ x: 4.6, z: -4.6, driving: false, car: PARKED_CAR, routine: r, day: 'sat', record: {}, prep: [], did: [], energy: 100, money: 0 }).step.join() === '1,6')
  check('only the step she is at has a button', stepsFor(r).filter((s) => promptFor(spotById(s.id), r)).length === 1)
  check('breakfast before the white coat', (() => { const o = stepsFor(r).map((s) => s.id); return o.indexOf('eat') < o.indexOf('dress') && o.indexOf('dress') < o.indexOf('mirror') })())
}
// from every room of the house and the campus to every spot there
{
  const start = [[4.55, -4.7], [1.6, -4.6], [2.6, -8.45], [6.3, -7.9], [2.5, 2.4]]
  const bad = []
  for (const s of [...SPOTS, ...LIFE_SPOTS.filter((q) => q.z > -11 && q.z < 1 && q.x < 9)]) for (const [x, z] of start) {
    const w = wayFor({ x, z }, { stand: { x: s.x, z: s.z } })
    if (!w || hits(w) || w.length > 25) bad.push(`${s.id} from ${x},${z}: ${w ? `${w.length.toFixed(1)} ${hits(w)}` : 'none'}`)
  }
  check('every spot of the house can be walked to from every room', bad.length === 0, bad.join('; '))
  const far = []
  for (const s of LIFE_SPOTS.filter((q) => q.z < -475)) for (const [x, z] of [[-160, -452], [-176.7, -484.4], [-190, -493], [-142, -483], [-160, -505], [-153.6, -446]]) {
    const w = wayFor({ x, z }, { stand: { x: s.x, z: s.z } })
    if (!w || hits(w)) far.push(`${s.id} from ${x},${z}: ${w ? hits(w) : 'none'}`)
  }
  check('and every spot of the campus', far.length === 0 && UNI_COLLIDERS.length > 0, far.slice(0, 6).join('; '))
}
{
  const t = performance.now()
  wayFor({ x: -160, z: -452 }, { stand: { x: -163.7, z: -502 } })
  const first = performance.now() - t
  const u = performance.now()
  for (let i = 0; i < 50; i++) wayFor({ x: -160 + i * 0.1, z: -452 }, { stand: { x: -163.7, z: -502 } })
  check('asking again is quick', (performance.now() - u) / 50 < 8, `first ${first.toFixed(0)} ms, then ${((performance.now() - u) / 50).toFixed(2)} ms`)
}
process.exit(failed ? 1 : 0)
