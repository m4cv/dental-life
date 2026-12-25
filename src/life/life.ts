// Daily life (Stage 12), as pure functions: hunger, energy and mood, what a day asks of her, sleeping, money, and the grade book.
// No React, no three.js, so scripts/test-life.mjs can run whole weeks on Node.
import { attendableOn, lecturesOn, SUBJECT_NAMES, type DayId, type SubjectId } from '../academics/timetable.ts'
import type { AttendanceRecord } from '../academics/attendance.ts'

export interface Needs {
  /** 0 = starving, 100 = just eaten. */
  food: number
  /** 0 = worn out, 100 = fresh. */
  energy: number
  /** 0 = low, 100 = happy. */
  mood: number
}
export const MORNING: Needs = { food: 55, energy: 100, mood: 70 }
const clamp = (v: number) => Math.max(0, Math.min(100, v))

/** Needs after `minutes` awake. Hunger empties in about 17 hours, energy in about 18; mood sinks only when one of them is low. */
export function pass(n: Needs, minutes: number): Needs {
  if (!(minutes > 0)) return n
  const food = clamp(n.food - minutes * 0.1)
  const energy = clamp(n.energy - minutes * (food < 15 ? 0.13 : 0.092))
  const mood = clamp(n.mood - minutes * (food < 20 || energy < 20 ? 0.07 : 0.012))
  return { food, energy, mood }
}
export const feel = (n: Needs, d: Partial<Needs>): Needs => ({ food: clamp(n.food + (d.food ?? 0)), energy: clamp(n.energy + (d.energy ?? 0)), mood: clamp(n.mood + (d.mood ?? 0)) })
/** Too tired to run, and the hand is less steady in the clinic. */
export const tired = (n: Needs): boolean => n.energy < 15
export const hungry = (n: Needs): boolean => n.food < 20

// ---- the week ----
export type AnyDay = DayId
export const WEEK: readonly { id: AnyDay; name: string; short: string }[] = [
  { id: 'sat', name: 'Saturday', short: 'Sat' }, { id: 'sun', name: 'Sunday', short: 'Sun' }, { id: 'mon', name: 'Monday', short: 'Mon' }, { id: 'tue', name: 'Tuesday', short: 'Tue' },
  { id: 'wed', name: 'Wednesday', short: 'Wed' }, { id: 'thu', name: 'Thursday', short: 'Thu' }, { id: 'fri', name: 'Friday', short: 'Fri' },
]
export const nextDay = (d: AnyDay): AnyDay => WEEK[(WEEK.findIndex((w) => w.id === d) + 1) % 7].id
/** The day after Friday starts a new week. */
export const nextWeek = (d: AnyDay, week: number): number => (d === 'fri' ? week + 1 : week)
export const WAKE = 6 * 60 + 30
/** A semester has four weeks: on the Saturday after them the results come. */
export const SEMESTER = 4
export const resultsToday = (day: AnyDay, week: number): boolean => day === 'sat' && week > 1 && (week - 1) % SEMESTER === 0

export interface Results {
  average: number | null
  attendance: number
  best: SubjectId | null
  passed: boolean
}
/** The end of a semester in a few numbers. Passed: an average of 50 and half of the classes. */
export function resultsOf(lines: readonly GradeLine[]): Results {
  const marked = lines.filter((l) => l.total !== null)
  const average = marked.length ? Math.round(marked.reduce((a, l) => a + (l.total as number), 0) / marked.length) : null
  const all = lines.reduce((a, l) => a + l.attended + l.missed, 0)
  const attendance = all ? Math.round((100 * lines.reduce((a, l) => a + l.attended, 0)) / all) : 0
  const best = marked.length ? marked.reduce((a, b) => ((b.total as number) > (a.total as number) ? b : a)).subject : null
  return { average, attendance, best, passed: average !== null && average >= 50 && attendance >= 50 }
}
/** From this time she may go to bed for the night. */
export const BEDTIME = 18 * 60
/** Later than this she is too tired to stay up. */
export const LAST_CALL = 25 * 60

/** How she wakes: seven and a half hours restore everything, less leaves her tired; she wakes hungry. */
export function wake(n: Needs, sleptAt: number): Needs {
  const hours = (24 * 60 + WAKE - sleptAt) / 60
  const rest = Math.min(1, hours / 7.5)
  return { food: clamp(Math.max(25, n.food - 30)), energy: clamp(40 + 60 * rest), mood: clamp(n.mood * 0.6 + 32 + 10 * (rest - 0.8)) }
}

// ---- money (Yemeni rials) ----
export const ALLOWANCE = 40000
export interface Good {
  id: string
  name: string
  price: number
  gives: Partial<Needs>
  /** Taken home instead of eaten on the spot. */
  keep?: boolean
  what: string
}
export type ShopId = 'market' | 'cafe' | 'books' | 'kiosk'
export const SHOPS: Record<ShopId, { name: string; hello: string; opens: number; closes: number; goods: Good[] }> = {
  market: { name: 'Al-Noor Grocery', hello: 'Welcome! Fresh bread just came in.', opens: 6 * 60, closes: 23 * 60, goods: [
    { id: 'water', name: 'Cold water', price: 300, gives: { energy: 3, mood: 1 }, what: 'Aden is hot, even in winter.' },
    { id: 'banana', name: 'Bananas from Lahj', price: 700, gives: { food: 14, energy: 4 }, what: 'Quick energy between lectures.' },
    { id: 'biscuits', name: 'Tea biscuits', price: 600, gives: { food: 10, mood: 3 }, what: 'Good with tea, less good for enamel.' },
    { id: 'groceries', name: 'Groceries for home', price: 6500, gives: { mood: 4 }, keep: true, what: 'Rice, fish, tomatoes: a better dinner tonight.' },
  ] },
  cafe: { name: 'Crater Café', hello: 'Tea or coffee today?', opens: 7 * 60, closes: 24 * 60, goods: [
    { id: 'tea', name: 'Adeni milk tea', price: 500, gives: { energy: 7, mood: 6 }, what: 'With cardamom, the way it should be.' },
    { id: 'coffee', name: 'Coffee', price: 1200, gives: { energy: 14, mood: 3 }, what: 'Yemen gave it to the world.' },
    { id: 'khameer', name: 'Khameer and cheese', price: 1500, gives: { food: 24, mood: 4 }, what: 'Warm sweet bread.' },
    { id: 'zurbian', name: 'Zurbian plate', price: 4500, gives: { food: 60, mood: 10 }, what: 'Adeni rice with meat, worth the money.' },
  ] },
  books: { name: 'Al-Hikma Bookshop', hello: 'Looking for something for your studies?', opens: 8 * 60, closes: 21 * 60, goods: [
    { id: 'cards', name: 'Revision cards', price: 5000, gives: { mood: 2 }, keep: true, what: 'Studying at home teaches more.' },
    { id: 'novel', name: 'A novel', price: 3500, gives: { mood: 14 }, what: 'Something that has nothing to do with teeth.' },
    { id: 'gift', name: 'A small gift', price: 4000, gives: { mood: 6 }, keep: true, what: 'For a friend at the university.' },
  ] },
  kiosk: { name: 'Courtyard kiosk', hello: 'What can I get you?', opens: 7 * 60, closes: 16 * 60, goods: [
    { id: 'kwater', name: 'Cold water', price: 300, gives: { energy: 3, mood: 1 }, what: 'You talk a lot in the clinic.' },
    { id: 'sandwich', name: 'Egg sandwich', price: 1500, gives: { food: 30, mood: 2 }, what: 'The classic between two sessions.' },
    { id: 'juice', name: 'Fresh lime juice', price: 1000, gives: { food: 5, energy: 7, mood: 5 }, what: 'Sweet, cold and sour.' },
  ] },
}
export const isOpen = (id: ShopId, now: number): boolean => now >= SHOPS[id].opens && now < SHOPS[id].closes

// ---- learning ----
export type Knowledge = Partial<Record<SubjectId, number>>
export interface QuizMark {
  subject: SubjectId
  right: number
  of: number
  kind: 'quiz' | 'exam'
}
export const learn = (k: Knowledge, s: SubjectId, by: number): Knowledge => ({ ...k, [s]: clamp((k[s] ?? 0) + by) })
/** Every subject she has a lecture in, or all nine. */
export const ALL_SUBJECTS = Object.keys(SUBJECT_NAMES) as SubjectId[]
/** What to study tonight: the subjects of tomorrow first, then the weakest. */
export function toStudy(day: AnyDay, k: Knowledge): SubjectId[] {
  const t = nextDay(day)
  const soon = t === 'fri' ? [] : attendableOn(t).flatMap((s) => s.subjects)
  const rank = (s: SubjectId) => (soon.includes(s) ? 0 : 200) + (k[s] ?? 0)
  return [...ALL_SUBJECTS].sort((a, b) => rank(a) - rank(b))
}
/** The last lecture of Thursday ends with the weekly exam. */
export const isExamDay = (day: AnyDay, sessionId: string): boolean => day === 'thu' && lecturesOn('thu').at(-1)?.id === sessionId

export interface GradeLine {
  subject: SubjectId
  attended: number
  missed: number
  quiz: number | null
  clinic: number | null
  total: number | null
}
export interface Attended {
  /** Session ids attended in earlier days, as `week:id`. */
  [key: string]: 'present' | 'late' | 'absent'
}
/** One line per subject: attendance counts 20, quizzes and exams 40, clinic cases 40 (or quizzes 80 where there is no clinic). */
export function gradeBook(att: Attended, quizzes: readonly QuizMark[], cases: readonly { subject: SubjectId; total: number }[], sessionSubjects: (id: string) => SubjectId[]): GradeLine[] {
  return ALL_SUBJECTS.map((subject) => {
    const mine = Object.entries(att).filter(([k]) => sessionSubjects(k.split(':')[1]).includes(subject))
    const attended = mine.filter(([, v]) => v !== 'absent').length
    const missed = mine.length - attended
    const q = quizzes.filter((x) => x.subject === subject)
    const quiz = q.length ? (100 * q.reduce((a, b) => a + b.right, 0)) / q.reduce((a, b) => a + b.of, 0) : null
    const c = cases.filter((x) => x.subject === subject)
    const clinic = c.length ? c.reduce((a, b) => a + b.total, 0) / c.length : null
    const parts: [number, number][] = []
    if (mine.length) parts.push([(100 * (attended - 0.3 * mine.filter(([, v]) => v === 'late').length)) / mine.length, 20])
    if (quiz !== null) parts.push([quiz, 40])
    if (clinic !== null) parts.push([clinic, 40])
    const w = parts.reduce((a, b) => a + b[1], 0)
    return { subject, attended, missed, quiz, clinic, total: w ? Math.round(parts.reduce((a, b) => a + b[0] * b[1], 0) / w) : null }
  })
}

// ---- what a day asks ----
export interface DayTask {
  id: string
  text: string
  done: boolean
}
export interface DayFacts {
  day: AnyDay
  now: number
  record: AttendanceRecord
  /** Things she did today: lunch, dinner, study, friend, groceries … */
  did: readonly string[]
}
export function tasksOf(f: DayFacts): DayTask[] {
  const out: DayTask[] = []
  if (f.day !== 'fri') {
    const all = attendableOn(f.day)
    const went = all.filter((s) => f.record[s.id]).length
    out.push({ id: 'classes', text: `Attend your classes (${went} of ${all.length})`, done: went === all.length })
    out.push({ id: 'lunch', text: 'Have lunch (the kiosk in the courtyard)', done: f.did.includes('lunch') })
    out.push({ id: 'friend', text: 'Talk to Noor in the courtyard', done: f.did.includes('friend') })
  } else out.push({ id: 'out', text: 'Buy something nice on Ninety Street', done: f.did.includes('out') })
  out.push({ id: 'study', text: 'Study at the dining table', done: f.did.includes('study') })
  out.push({ id: 'dinner', text: 'Have dinner at home', done: f.did.includes('dinner') })
  return out
}
/** A small lift for a day well spent, on waking up. */
export const dayBonus = (tasks: readonly DayTask[]): number => Math.round((12 * tasks.filter((t) => t.done).length) / Math.max(1, tasks.length))

export const money = (v: number): string => `${v.toLocaleString('en-US')} YER`
