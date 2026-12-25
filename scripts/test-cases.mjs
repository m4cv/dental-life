// The dental cases (src/clinic): the data is complete, every case can be played to the end, and the mark follows how it was played.
import { CASES } from '../src/clinic/cases.ts'
import { TOOLS } from '../src/clinic/tools.ts'
import * as E from '../src/clinic/engine.ts'
import { clinicSessionsOn, DAYS } from '../src/academics/timetable.ts'

let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}

function play(id, clean) {
  let s = E.begin(E.startCase(id))
  const c = E.dataOf(s)
  let last = E.progress(s)
  let forward = true
  const next = (t) => {
    s = t
    const p = E.progress(s)
    if (p < last - 1e-9) forward = false
    last = p
  }
  for (const h of clean ? c.history : c.history.slice(-2)) next(E.ask(s, h.id))
  next(E.goOn(s))
  for (const x of clean ? c.exam : c.exam.slice(0, 2)) next(E.test(s, x.id))
  next(E.goOn(s))
  if (!clean) next(E.diagnose(s, c.diagnosis.options[1]))
  next(E.diagnose(s, c.diagnosis.options[0]))
  next(E.goOn(s))
  for (let i = 0; i < 80 && s.phase !== 'report'; i++) {
    const q = E.questionOf(s)
    if (q) {
      if (!clean) next(E.answer(s, q.options[1]))
      next(E.answer(s, q.options[0]))
      next(E.goOn(s))
    } else if (s.phase === 'pick') {
      const step = E.stepOf(s)
      if (!clean) next(E.pick(s, step.others[0]))
      next(E.pick(s, step.tool))
      next(E.goOn(s))
    } else if (s.phase === 'work') next(E.finishWork(s, clean ? 1 : 0.4, clean ? 0 : 1))
  }
  return { s, forward, report: E.report(s) }
}

check('there are ten patients with different ids', CASES.length === 10 && new Set(CASES.map((c) => c.id)).size === 10)
for (const c of CASES) {
  const qs = [...c.steps.filter((s) => s.ask).map((s) => s.ask), c.advice, c.diagnosis]
  const data =
    qs.every((q) => q.options.length === 4 && new Set(q.options).size === 4 && q.because) &&
    c.steps.every((s) => TOOLS[s.tool] && s.others.length === 3 && new Set([s.tool, ...s.others]).size === 4 && s.others.every((o) => TOOLS[o])) &&
    c.steps.every((s) => s.handling.sites.length > 0 && s.handling.seconds > 0 && (s.handling.kind === 'rub' || (s.handling.gauge && s.handling.gauge.from < s.handling.gauge.to && s.handling.gauge.to < s.handling.gauge.max))) &&
    c.history.length === 4 && c.exam.length === 4 && c.exam.some((x) => x.xray) && c.history.some((h) => /medicine/i.test(h.ask))
  check(`${c.id}: the data is complete`, data)
  const good = play(c.id, true)
  const bad = play(c.id, false)
  check(`${c.id}: played well it ends with full marks`, good.s.phase === 'report' && good.report.total === 100 && good.report.grade === 'Excellent', String(good.report.total))
  check(`${c.id}: played badly it ends too, with a low mark`, bad.s.phase === 'report' && bad.report.total < 60, String(bad.report.total))
  check(`${c.id}: the clock never runs backwards`, good.forward && bad.forward)
  const look = E.lookAt(good.s)
  check(`${c.id}: at the end the mouth is tidy (no dam, no gel, no decay unless the tooth is out)`, look.dam === 0 && look.blue === 0 && look.gauze === 0 && look.putty === 0 && (look.caries === 0 || look.out === 1))
}
const subjects = new Set(CASES.map((c) => c.subject))
const sessions = DAYS.flatMap((d) => clinicSessionsOn(d.id))
check('every clinic session of her week has a patient', sessions.every((s) => E.caseFor(s.subjects, [])) && sessions.every((s) => s.subjects.some((x) => subjects.has(x))))
check('the next time it is another patient', sessions.every((s) => { const a = E.caseFor(s.subjects, []); return E.caseFor(s.subjects, [a.id]).id !== a.id }))
const firsts = CASES.map((c) => E.shuffled(c.diagnosis.options, c.id).indexOf(c.diagnosis.options[0]))
check('the right answer is not always in the same place', new Set(firsts).size >= 3, firsts.join(' '))
const hold = { kind: 'hold', sites: ['occlusal'], seconds: 4, how: '', gauge: { unit: 's', max: 30, from: 20, to: 27 } }
check('letting go inside the window is perfect, outside it is worse, far too early does not count', E.holdQuality(hold, 22) === 1 && E.holdQuality(hold, 29) < 1 && E.holdQuality(hold, 14) < E.holdQuality(hold, 18) && E.tooShort(hold, 5) && !E.tooShort(hold, 15))

console.log(failed ? `\n${failed} case checks FAILED` : '\nAll case checks passed.')
process.exit(failed ? 1 : 0)
