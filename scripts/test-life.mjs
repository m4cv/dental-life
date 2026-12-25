// Daily life (src/life): needs, sleeping, the week, money, quizzes, grades, the places and the way home. Plain Node.
import * as L from '../src/life/life.ts'
import { QUESTIONS } from '../src/life/questions.ts'
import * as Q from '../src/life/quiz.ts'
import { MESSAGES, TALKERS, inbox, lineFor } from '../src/life/people.ts'
import { LIFE_SPOTS } from '../src/life/places.ts'
import { SPOTS } from '../src/home/homeLayout.ts'
import { WORLD_COLLIDERS, ROUTE_BOUNDS, worldZoneAt } from '../src/streets/routeLayout.ts'
import { HOME_LENGTH, HOME_ROUTE, guideHome } from '../src/streets/homeRoute.ts'
import { guideOut } from '../src/academics/guide.ts'
import { daylight } from '../src/environment/daytime.ts'
import { attendableOn, lecturesOn, sessionById } from '../src/academics/timetable.ts'
import { PLAYER_RADIUS } from '../src/controls/movement.ts'
import { pointBlocked } from '../src/controls/movement.ts'

let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}

// ---- needs over a whole week ----
{
  let n = L.MORNING
  let day = 'sat'
  let week = 1
  const lows = []
  for (let i = 0; i < 14; i++) {
    n = L.feel(n, { food: 45 }) // breakfast
    n = L.pass(n, 6 * 60)
    lows.push(Math.min(n.food, n.energy, n.mood))
    n = L.feel(n, { food: 30 }) // a sandwich
    n = L.pass(n, 6 * 60)
    lows.push(Math.min(n.food, n.energy, n.mood))
    n = L.feel(n, { food: 60, mood: 10 }) // dinner
    n = L.pass(n, 3 * 60)
    week = L.nextWeek(day, week)
    day = L.nextDay(day)
    n = L.wake(n, 22 * 60)
  }
  check('two normal weeks are comfortable: nothing falls under 15', Math.min(...lows) > 15, Math.min(...lows).toFixed(0))
  check('after 14 days it is Saturday of week 3', day === 'sat' && week === 3, `${day} ${week}`)
}
check('going to bed at 22:00 restores everything, at 01:00 not', L.wake(L.MORNING, 22 * 60).energy === 100 && L.wake(L.MORNING, 25 * 60).energy < 95)
check('without food for a day she is hungry and tired', (() => { const n = L.pass({ food: 25, energy: 100, mood: 70 }, 16 * 60); return L.hungry(n) && L.tired(n) })())
check('Friday comes after Thursday and has no classes', L.nextDay('thu') === 'fri' && attendableOn('fri').length === 0)

// ---- money ----
const spend = 6 * (1500 + 500) + 6500 + 4500
check('the allowance covers a normal week and leaves something', spend < L.ALLOWANCE && spend > L.ALLOWANCE / 4, `${spend} of ${L.ALLOWANCE}`)
check('shops open and close', !L.isOpen('books', 7 * 60) && L.isOpen('books', 12 * 60) && !L.isOpen('kiosk', 17 * 60))

// ---- questions and quizzes ----
const banks = Object.entries(QUESTIONS)
check('nine subjects with eight questions each, four different answers and a reason', banks.length === 9 && banks.every(([, b]) => b.length === 8 && b.every((x) => new Set(x.a).size === 4 && x.why.length > 10)))
{
  let q = Q.makeQuiz('t', 'quiz', ['endo3'], 3, 0)
  const again = Q.makeQuiz('t', 'quiz', ['endo3'], 3, 1)
  check('the next quiz of a subject asks other questions', q.items.every((x) => !again.items.some((y) => y.item.q === x.item.q)))
  for (const x of q.items) q = Q.next(Q.choose(q, x.item.a[0]))
  check('all right gives three of three', Q.finished(q) && Q.rightOf(q) === 3)
  const e = Q.makeQuiz('e', 'exam', Object.keys(QUESTIONS), 10, 4)
  check('an exam of ten covers all nine subjects without repeating a question', new Set(e.items.map((x) => x.subject)).size === 9 && new Set(e.items.map((x) => x.item.q)).size === 10)
}
check('the weekly exam follows the last lecture of Thursday, and only that', L.isExamDay('thu', lecturesOn('thu').at(-1).id) && !L.isExamDay('mon', 'mon-endo3'))
check('tonight she studies what comes tomorrow', L.toStudy('sat', {}).slice(0, 2).sort().join() === 'endo3,opDent4', L.toStudy('sat', {}).slice(0, 2).join())

// ---- the grade book ----
{
  const g = L.gradeBook({ '1:sun-endo3': 'present', '1:mon-endo3': 'absent' }, [{ subject: 'endo3', right: 2, of: 3, kind: 'quiz' }], [{ subject: 'endo3', total: 90 }], (id) => sessionById(id)?.subjects ?? [])
  const e = g.find((x) => x.subject === 'endo3')
  check('attendance, quizzes and clinic make one mark', e.attended === 1 && e.missed === 1 && e.total === Math.round((50 * 20 + 66.667 * 40 + 90 * 40) / 100), String(e.total))
  check('a subject without anything has no mark', g.find((x) => x.subject === 'research').total === null)
}

{
  const line = (subject, attended, missed, total) => ({ subject, attended, missed, quiz: total, clinic: null, total })
  const a = L.resultsOf([line('endo3', 8, 0, 80), line('perio1', 4, 4, 60), line('research', 0, 0, null)])
  check('the semester ends with an average, the attendance and the best subject', a.average === 70 && a.attendance === 75 && a.best === 'endo3' && a.passed, JSON.stringify(a))
  check('without attending she does not pass', !L.resultsOf([line('endo3', 1, 7, 90)]).passed && !L.resultsOf([]).passed)
  check('the results come on the Saturday after four weeks', L.resultsToday('sat', 5) && !L.resultsToday('sat', 1) && !L.resultsToday('sun', 5) && !L.resultsToday('sat', 4) && L.resultsToday('sat', 9))
}

// ---- people and messages ----
check('everyone has something to say every day', Object.keys(TALKERS).every((id) => L.WEEK.every((d) => lineFor(id, d.id, 2).answers.length >= 2)))
check('messages come at their time', inbox('sat', 1, 380).length === 0 && inbox('sat', 1, 1000).length === 3 && inbox('sat', 2, 1000).length === 1 && new Set(MESSAGES.map((m) => m.id)).size === MESSAGES.length)

// ---- places ----
const free = (x, z) => !WORLD_COLLIDERS.some((c) => pointBlocked(x, z, 0.3, c, PLAYER_RADIUS - 0.02) || pointBlocked(x, z, 0.75, c, PLAYER_RADIUS - 0.02))
for (const s of LIFE_SPOTS) check(`${s.id}: she can stand there`, free(s.x, s.z) && s.x > ROUTE_BOUNDS.minX && s.z > ROUTE_BOUNDS.minZ, `${s.x}, ${s.z}`)
check('ids are unique', new Set([...SPOTS, ...LIFE_SPOTS].map((s) => s.id)).size === SPOTS.length + LIFE_SPOTS.length)

// ---- the way home ----
{
  let ok = true
  let last = Infinity
  let x = HOME_ROUTE[0][0]
  let z = HOME_ROUTE[0][1]
  let n = 0
  while (n++ < 3000) {
    const g = guideHome(x, z)
    if (g.remaining < 6) break
    if (g.remaining > last + 3) ok = false
    last = Math.min(last, g.remaining)
    const d = Math.hypot(g.aim.x - x, g.aim.z - z) || 1
    x += ((g.aim.x - x) / d) * 0.8
    z += ((g.aim.z - z) / d) * 0.8
  }
  check('following the arrow leads home', ok && last < 14 && worldZoneAt(x, z) !== 'university', `${n} steps of 0.8 m for ${HOME_LENGTH.toFixed(0)} m`)
}
{
  let bad = ''
  for (const [sx, sz] of [[-184, -490], [-176.7, -481.3], [-147, -486], [-160, -500], [-141, -485.7], [-170, -488]]) {
    let x = sx
    let z = sz
    let n = 0
    for (; n < 900; n++) {
      const g = guideOut(x, z)
      if (!g) break
      const d = Math.hypot(g.aim.x - x, g.aim.z - z) || 1
      x += ((g.aim.x - x) / d) * 0.25
      z += ((g.aim.z - z) / d) * 0.25
    }
    if (n >= 900) bad += ` ${sx},${sz}`
  }
  check('from every room the way out leads outside', !bad, bad)
}

// ---- the light of the day ----
check('morning is day, 17:30 golden, 20:00 night; the lamps follow', daylight(420).sky === 'day' && daylight(1050).sky === 'gold' && daylight(1200).sky === 'night' && daylight(420).lamps === 0 && daylight(1200).lamps === 1 && daylight(1500).sky === 'night')
{
  let jump = 0
  for (let m = 360; m < 1500; m++) jump = Math.max(jump, Math.abs(daylight(m).lamps - daylight(m + 1).lamps))
  check('the lamps do not jump', jump < 0.2, jump.toFixed(2))
}

console.log(failed ? `\n${failed} life checks FAILED` : '\nAll life checks passed.')
process.exit(failed ? 1 : 0)
