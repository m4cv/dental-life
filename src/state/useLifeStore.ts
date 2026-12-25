import { create } from 'zustand'
import { play } from '@/audio/sound'
import { attendableOn, isAttendable, sessionById, type SubjectId } from '@/academics/timetable'
import { lectureState } from '@/academics/attendance'
import { caseById } from '@/clinic/cases'
import { useAcademicStore } from './useAcademicStore'
import { useCaseStore } from './useCaseStore'
import { useClinicStore } from './useClinicStore'
import { useRouteStore } from './useRouteStore'
import { useRoutineStore } from './useRoutineStore'
import { ALLOWANCE, BEDTIME, LAST_CALL, MORNING, SHOPS, dayBonus, feel, gradeBook, isExamDay, learn, nextDay, nextWeek, pass, tasksOf, toStudy, wake, type Attended, type DayTask, type GradeLine, type Knowledge, type Needs, type QuizMark, type ShopId } from '@/life/life'
import type { TalkId } from '@/life/people'
import { makeQuiz, rightOf, type QuizState } from '@/life/quiz'
import { carFromQuery } from '@/vehicle/carLayout'
import { ROUTE_BOUNDS } from '@/streets/routeLayout'
import { rigOrder } from '@/world/rigOrder'

export type Panel = { kind: 'shop'; shop: ShopId } | { kind: 'talk'; who: TalkId } | { kind: 'quiz' } | { kind: 'night'; from: string; to: string; tasks: DayTask[] } | { kind: 'phone' } | { kind: 'certificate' } | null

/** What is kept of daily life (also in a saved game). */
export interface LifeData {
  week: number
  needs: Needs
  money: number
  /** What she did today (lunch, study, …), and things she carries home. */
  did: string[]
  bag: string[]
  knowledge: Knowledge
  quizzes: QuizMark[]
  attended: Attended
  /** Quizzes so far: each one brings other questions. */
  turn: number
}
export const freshLife = (): LifeData => ({ week: 1, needs: MORNING, money: ALLOWANCE, did: [], bag: [], knowledge: {}, quizzes: [], attended: {}, turn: 0 })

interface LifeStore extends LifeData {
  panel: Panel
  quiz: QuizState | null
  /** False in the test scenes that have no daily life. */
  on: boolean
  start: () => void
  open: (p: Panel) => void
  close: () => void
  buy: (shop: ShopId, good: string) => void
  mark: (what: string) => void
  lift: (d: Partial<Needs>) => void
  startQuiz: (q: QuizState) => void
  playQuiz: (move: (q: QuizState) => QuizState) => void
  endQuiz: () => void
  /** The lecture is over: the lecturer asks a few questions (an exam at the end of the week). */
  afterLecture: (sessionId: string) => void
  study: () => void
  /** She lies down: the screen goes dark, then `morning` begins. */
  sleep: () => void
  morning: () => void
}

/** ?quiz=off: no questions after a lecture (for the tests of the timetable). */
const QUIZ = new URLSearchParams(window.location.search).get('quiz') !== 'off'
const now = () => useRoutineStore.getState().routine.minutes
const say = (t: string) => useRoutineStore.getState().say(t)

export const todayTasks = (s: LifeData): DayTask[] => {
  const a = useAcademicStore.getState()
  return tasksOf({ day: a.day, now: now(), record: a.record, did: s.did })
}

export const useLifeStore = create<LifeStore>()((set, get) => ({
  ...freshLife(),
  panel: null,
  quiz: null,
  on: false,
  start: () => set({ ...freshLife(), panel: null, quiz: null, on: true }),
  open: (panel) => set({ panel }),
  close: () => set({ panel: null }),
  mark: (what) => {
    const { did } = get()
    if (!did.includes(what)) set({ did: [...did, what] })
  },
  lift: (d) => set({ needs: feel(get().needs, d) }),
  buy: (shop, id) => {
    const good = SHOPS[shop].goods.find((g) => g.id === id)
    const s = get()
    if (!good || s.money < good.price) return
    set({ money: s.money - good.price, needs: feel(s.needs, good.gives), bag: good.keep ? [...s.bag, good.id] : s.bag })
    const t = now()
    if ((good.gives.food ?? 0) >= 14 && t >= 11 * 60 && t < 17 * 60) get().mark('lunch')
    if (shop !== 'kiosk') get().mark('out')
    useRoutineStore.getState().advanceTo(t + ((good.gives.food ?? 0) >= 20 ? 12 : 3))
  },
  startQuiz: (quiz) => set({ quiz, panel: { kind: 'quiz' }, turn: get().turn + 1 }),
  playQuiz: (move) => {
    const { quiz } = get()
    if (!quiz) return
    const next = move(quiz)
    if (next.chosen.length > quiz.chosen.length) play(next.chosen.at(-1) === next.items[next.at].item.a[0] ? 'good' : 'bad')
    set({ quiz: next })
  },
  endQuiz: () => {
    const { quiz, knowledge, quizzes } = get()
    if (!quiz) return
    let k = knowledge
    const bySubject = new Map<SubjectId, { right: number; of: number }>()
    quiz.items.forEach((x, i) => {
      const ok = quiz.chosen[i] === x.item.a[0]
      k = learn(k, x.subject, ok ? 4 : 2)
      const b = bySubject.get(x.subject) ?? { right: 0, of: 0 }
      bySubject.set(x.subject, { right: b.right + (ok ? 1 : 0), of: b.of + 1 })
    })
    const kind = quiz.kind
    const marks = kind === 'study' ? [] : [...bySubject].map(([subject, m]) => ({ subject, ...m, kind }))
    const share = rightOf(quiz) / quiz.items.length
    set({ knowledge: k, quizzes: [...quizzes, ...marks], quiz: null, panel: null, needs: feel(get().needs, { mood: Math.round(share * 10 - 2) }) })
    say(kind === 'study' ? `You studied: ${rightOf(quiz)} of ${quiz.items.length} right` : `${kind === 'exam' ? 'Weekly exam' : 'Quiz'}: ${rightOf(quiz)} of ${quiz.items.length} · in your grade book`)
  },
  afterLecture: (sessionId) => {
    const s = sessionById(sessionId)
    const { on, turn } = get()
    if (!s || !on || !QUIZ) return
    const { day } = useAcademicStore.getState()
    if (isExamDay(day, sessionId)) {
      const all = [...new Set([...s.subjects, ...(['sat', 'mon', 'wed'] as const).flatMap((d) => attendableOn(d).flatMap((x) => x.subjects))])]
      get().startQuiz(makeQuiz('Weekly exam', 'exam', all, 10, turn))
    } else get().startQuiz(makeQuiz('Before you go: three questions', 'quiz', s.subjects, 3, turn))
  },
  study: () => {
    const { knowledge, turn, bag } = get()
    const { day } = useAcademicStore.getState()
    get().mark('study')
    // with the revision cards an evening covers more
    get().startQuiz(makeQuiz('Evening study', 'study', toStudy(day, knowledge).slice(0, 2), bag.includes('cards') ? 8 : 5, turn))
  },
  sleep: () => {
    const { day } = useAcademicStore.getState()
    set({ panel: { kind: 'night', from: day, to: nextDay(day), tasks: todayTasks(get()) } })
  },
  morning: () => {
    const s = get()
    const a = useAcademicStore.getState()
    const t = now()
    const attended: Attended = { ...s.attended }
    for (const x of attendableOn(a.day)) attended[`${s.week}:${x.id}`] = a.record[x.id] ?? 'absent'
    const day = nextDay(a.day)
    const week = nextWeek(a.day, s.week)
    const bonus = dayBonus(todayTasks(s))
    set({
      attended,
      week,
      needs: feel(wake(s.needs, Math.max(t, BEDTIME)), { mood: bonus }),
      money: s.money + (day === 'sat' ? ALLOWANCE : 0),
      did: [],
      bag: s.bag.filter((b) => b !== 'groceries'),
    })
    a.reset()
    a.setDay(day)
    useRouteStore.getState().reset()
    useClinicStore.getState().reset()
    useRoutineStore.getState().reset(day === 'fri')
    // she wakes beside her bed; the car stands in the lane again (her brother brings it home if she left it)
    rigOrder.give({ at: { x: 4.6, z: -4.6, heading: -Math.PI / 2 }, car: carFromQuery('', ROUTE_BOUNDS) })
    if (day === 'sat') say('A new week. Your allowance is in your bag.')
  },
}))

// hunger, energy and mood follow the clock, whoever moves it
useRoutineStore.subscribe((s, was) => {
  const d = s.routine.minutes - was.routine.minutes
  const life = useLifeStore.getState()
  if (!life.on) return
  let needs = d > 0 && d < 600 ? pass(life.needs, d) : life.needs
  // breakfast, when that step of the morning is done
  if (s.routine.done.includes('eat') && !was.routine.done.includes('eat')) needs = feel(needs, { food: 45, mood: 4 })
  if (needs !== life.needs) useLifeStore.setState({ needs })
  // one in the morning: she falls asleep wherever she is and wakes at home
  if (s.routine.minutes >= LAST_CALL && was.routine.minutes < LAST_CALL && !life.panel) life.sleep()
})

/** One line per subject, with today's sessions that are over counted in. */
export function grades(): GradeLine[] {
  const s = useLifeStore.getState()
  const a = useAcademicStore.getState()
  const att: Attended = { ...s.attended }
  for (const x of attendableOn(a.day)) {
    const st = lectureState(x, now(), a.record)
    if (st === 'present' || st === 'late' || st === 'absent') att[`${s.week}:${x.id}`] = st
  }
  const cases = useCaseStore.getState().records.flatMap((r) => {
    const c = caseById(r.caseId)
    return c ? [{ subject: c.subject as SubjectId, total: r.total }] : []
  })
  return gradeBook(att, s.quizzes, cases, (id) => sessionById(id)?.subjects ?? [])
}
/** True when nothing is left to attend today. */
export const classesOver = (): boolean => {
  const a = useAcademicStore.getState()
  return attendableOn(a.day).filter(isAttendable).every((x) => ['present', 'late', 'absent', 'closed'].includes(lectureState(x, now(), a.record)))
}

// for the test scripts: daily life can be read and moved from the page
;(window as unknown as { __life?: unknown }).__life = { life: useLifeStore, routine: useRoutineStore, academic: useAcademicStore, order: rigOrder }
