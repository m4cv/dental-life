// The saved game (Stage 13): what is kept, and how a stored text is checked before it is trusted. Pure, so scripts/test-save.mjs can
// damage it in every way. The game keeps ONE save on the phone itself (localStorage); nothing leaves the phone.
import { SESSIONS, dayById, type DayId } from '../academics/timetable.ts'
import type { AttendanceRecord } from '../academics/attendance.ts'
import { caseById } from '../clinic/cases.ts'
import { ROUTINE_STEPS, formatClock, type RoutineState } from '../home/routine.ts'
import type { ClinicStepId } from '../home/homeLayout.ts'
import { WEEK, type Attended, type Knowledge, type Needs, type QuizMark } from '../life/life.ts'

export const SAVE_KEY = 'dental-life.save'
export const SAVE_VERSION = 1

export interface Place {
  x: number
  z: number
  heading: number
}
export interface SaveData {
  v: typeof SAVE_VERSION
  /** When it was written (milliseconds since 1970), for the menu. */
  savedAt: number
  day: DayId
  routine: RoutineState
  record: AttendanceRecord
  arrivedAt: number | null
  enteredAt: number | null
  prep: ClinicStepId[]
  cases: { caseId: string; sessionId: string; total: number }[]
  life: { week: number; needs: Needs; money: number; did: string[]; bag: string[]; knowledge: Knowledge; quizzes: QuizMark[]; attended: Attended; turn: number }
  player: Place
  car: Place
  driving: boolean
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown, lo = -Infinity, hi = Infinity): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.length < 500 && v.every((x) => typeof x === 'string' && x.length < 80)
const place = (v: unknown): v is Obj & Place => isObj(v) && num(v.x, -300, 200) && num(v.z, -600, 100) && num(v.heading, -100, 100)
const clock = (v: unknown): v is number | null => v === null || num(v, 0, 3000)

/** Reads a stored text: the save, or null when it is missing, broken, from another version or makes no sense. */
export function parseSave(text: string | null): SaveData | null {
  if (!text) return null
  let s: unknown
  try {
    s = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObj(s) || s.v !== SAVE_VERSION || !num(s.savedAt, 0)) return null
  if (!WEEK.some((d) => d.id === s.day)) return null
  const r = s.routine
  if (!isObj(r) || !num(r.minutes, 0, 3000) || typeof r.doorOpen !== 'boolean' || !strings(r.done) || !r.done.every((id) => ROUTINE_STEPS.some((q) => q.id === id))) return null
  if (!isObj(s.record) || !Object.entries(s.record).every(([k, v]) => SESSIONS.some((q) => q.id === k) && (v === 'present' || v === 'late'))) return null
  if (!clock(s.arrivedAt) || !clock(s.enteredAt)) return null
  if (!strings(s.prep) || !s.prep.every((p) => p === 'wash' || p === 'mask' || p === 'gloves')) return null
  if (!Array.isArray(s.cases) || !s.cases.every((c) => isObj(c) && typeof c.caseId === 'string' && !!caseById(c.caseId) && typeof c.sessionId === 'string' && num(c.total, 0, 100))) return null
  const l = s.life
  if (!isObj(l) || !num(l.week, 1, 10000) || !num(l.money, 0, 1e9) || !num(l.turn, 0, 1e6) || !strings(l.did) || !strings(l.bag)) return null
  if (!isObj(l.needs) || !num(l.needs.food, 0, 100) || !num(l.needs.energy, 0, 100) || !num(l.needs.mood, 0, 100)) return null
  if (!isObj(l.knowledge) || !Object.values(l.knowledge).every((v) => num(v, 0, 100))) return null
  if (!isObj(l.attended) || !Object.values(l.attended).every((v) => v === 'present' || v === 'late' || v === 'absent')) return null
  if (!Array.isArray(l.quizzes) || !l.quizzes.every((q) => isObj(q) && typeof q.subject === 'string' && num(q.right, 0, 100) && num(q.of, 1, 100) && (q.right as number) <= (q.of as number))) return null
  if (!place(s.player) || !place(s.car) || typeof s.driving !== 'boolean') return null
  return s as unknown as SaveData
}

/** One line for the menu: "Week 2 · Monday 10:20". */
export const describeSave = (s: SaveData): string => `Week ${s.life.week} · ${dayById(s.day).name} ${formatClock(s.routine.minutes)}`
