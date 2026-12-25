// How a dental case is played, as pure functions (no React, no three.js): the order of its parts, the choices, the work with the
// instrument, and the doctor's mark at the end. scripts/test-cases.mjs plays every case with it.
import type { SubjectId } from '../academics/timetable.ts'
import { CASES, caseById } from './cases.ts'
import type { DentalCase, Handling, MouthLook, Question, Step } from './types.ts'

export type Phase = 'intro' | 'history' | 'exam' | 'diagnosis' | 'question' | 'pick' | 'work' | 'advice' | 'report'

export interface CaseState {
  id: string
  phase: Phase
  asked: string[]
  tested: string[]
  /** Wrong answers given to the diagnosis, the questions and the choice of instruments. */
  wrongDx: number
  wrongAsk: number
  wrongTool: number
  step: number
  /** How well each finished step was done, 0..1. */
  hands: number[]
  slips: number
  /** What was just explained (shown until she goes on). */
  note: { good: boolean; text: string } | null
}

export const CLEAN_MOUTH: MouthLook = {
  caries: 0, cavity: 0, access: 0, dam: 0, matrix: 0, etch: 0, bond: 0, fill: 0, temp: 0, gutta: 0, prep: 0, crown: 0, cord: 0, putty: 0, broken: 0,
  loose: 0, out: 0, clot: 0, gauze: 0, stitches: 0, inflamed: 0, plaque: 0, calculus: 0, recession: 0, blue: 0,
}

export const startCase = (id: string): CaseState => ({ id, phase: 'intro', asked: [], tested: [], wrongDx: 0, wrongAsk: 0, wrongTool: 0, step: 0, hands: [], slips: 0, note: null })

export const dataOf = (s: CaseState): DentalCase => {
  const c = caseById(s.id)
  if (!c) throw new Error(`no case ${s.id}`)
  return c
}
export const stepOf = (s: CaseState): Step | undefined => dataOf(s).steps[s.step]

/** The same mixing every time for the same words, so the right answer is not always the first one. */
export function shuffled<T extends string>(options: readonly T[], seed: string): T[] {
  const key = (t: string) => {
    let h = 2166136261
    for (const ch of seed + t) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
    return (h ^ (h >>> 13)) >>> 0
  }
  return [...options].sort((a, b) => key(a) - key(b))
}

const opening = (step: Step | undefined): Phase => (!step ? 'advice' : step.ask ? 'question' : 'pick')

export const begin = (s: CaseState): CaseState => (s.phase === 'intro' ? { ...s, phase: 'history' } : s)
export const ask = (s: CaseState, id: string): CaseState => (s.phase === 'history' && !s.asked.includes(id) ? { ...s, asked: [...s.asked, id] } : s)
export const test = (s: CaseState, id: string): CaseState => (s.phase === 'exam' && !s.tested.includes(id) ? { ...s, tested: [...s.tested, id] } : s)
/** At least two questions and two tests before she may go on. */
export const mayGoOn = (s: CaseState): boolean => (s.phase === 'history' ? s.asked.length >= 2 : s.phase === 'exam' ? s.tested.length >= 2 : s.note !== null && s.note.good)

/** The "Continue" button: from the history to the examination, from there to the diagnosis, and on after an explanation. */
export function goOn(s: CaseState): CaseState {
  if (!mayGoOn(s)) return s
  const clear = { ...s, note: null }
  switch (s.phase) {
    case 'history':
      return { ...clear, phase: 'exam' }
    case 'exam':
      return { ...clear, phase: 'diagnosis' }
    case 'diagnosis':
      return { ...clear, phase: opening(dataOf(s).steps[0]) }
    case 'question':
      return { ...clear, phase: 'pick' }
    case 'pick':
      return { ...clear, phase: 'work' }
    case 'advice':
      return { ...clear, phase: 'report' }
    default:
      return s
  }
}

export function diagnose(s: CaseState, option: string): CaseState {
  const { diagnosis } = dataOf(s)
  if (s.phase !== 'diagnosis' || s.note?.good) return s
  return option === diagnosis.options[0] ? { ...s, note: { good: true, text: diagnosis.because } } : { ...s, wrongDx: s.wrongDx + 1, note: { good: false, text: 'The findings do not fit that. Look at them again.' } }
}

export const questionOf = (s: CaseState): Question | undefined => (s.phase === 'advice' ? dataOf(s).advice : s.phase === 'question' ? stepOf(s)?.ask : undefined)

export function answer(s: CaseState, option: string): CaseState {
  const q = questionOf(s)
  if (!q || s.note?.good) return s
  return option === q.options[0] ? { ...s, note: { good: true, text: q.because } } : { ...s, wrongAsk: s.wrongAsk + 1, note: { good: false, text: 'Not that one. Think about what could go wrong.' } }
}

export function pick(s: CaseState, tool: string): CaseState {
  const step = stepOf(s)
  if (s.phase !== 'pick' || !step || s.note?.good) return s
  return tool === step.tool ? { ...s, note: { good: true, text: step.why } } : { ...s, wrongTool: s.wrongTool + 1, note: { good: false, text: 'That is not the instrument for this step.' } }
}

/** The work of a step is finished with this quality (0..1) and so many slips. */
export function finishWork(s: CaseState, quality: number, slips = 0): CaseState {
  if (s.phase !== 'work') return s
  const step = s.step + 1
  return { ...s, step, hands: [...s.hands, Math.max(0, Math.min(1, quality))], slips: s.slips + slips, note: null, phase: opening(dataOf(s).steps[step]) }
}

/** How a hold was let go at `value`: 1 inside the window, less the farther out. */
export function holdQuality(h: Handling, value: number): number {
  const g = h.gauge
  if (!g) return 1
  if (value >= g.from && value <= g.to) return 1
  const off = value < g.from ? g.from - value : value - g.to
  return Math.max(0.2, 1 - (off / g.max) * 4)
}
/** Let go this early and the step is not done: hold again. */
export const tooShort = (h: Handling, value: number): boolean => !!h.gauge && value < h.gauge.from * 0.6

/** The mouth before the running step, plus the running step's own changes at `p` (0..1). */
export function lookAt(s: CaseState, p = 0): MouthLook {
  const c = dataOf(s)
  const out: MouthLook = { ...CLEAN_MOUTH, ...c.start }
  c.steps.slice(0, s.step).forEach((q) => Object.assign(out, q.gives))
  const step = c.steps[s.step]
  if (step && s.phase === 'work' && p > 0) for (const [k, v] of Object.entries(step.gives) as [keyof MouthLook, number][]) out[k] += (v - out[k]) * Math.min(1, p)
  return out
}

/** How far the case is, 0..1, for the clock of the session: never backwards. */
export function progress(s: CaseState): number {
  const c = dataOf(s)
  const n = c.steps.length
  const at: Record<Phase, number> = { intro: 0, history: 0.02 + 0.08 * Math.min(1, s.asked.length / c.history.length), exam: 0.12 + 0.1 * Math.min(1, s.tested.length / c.exam.length), diagnosis: 0.24, question: 0, pick: 0, work: 0, advice: 0.94, report: 0.97 }
  const within = s.phase === 'pick' ? 0.3 : s.phase === 'work' ? 0.45 : 0
  return s.phase === 'question' || s.phase === 'pick' || s.phase === 'work' ? 0.26 + (0.66 * (s.step + within)) / n : at[s.phase]
}

export interface Report {
  parts: { label: string; points: number; of: number; tip: string }[]
  total: number
  grade: 'Excellent' | 'Very good' | 'Good' | 'Pass' | 'Fail'
}

export const gradeOf = (total: number): Report['grade'] => (total >= 90 ? 'Excellent' : total >= 80 ? 'Very good' : total >= 65 ? 'Good' : total >= 50 ? 'Pass' : 'Fail')

export function report(s: CaseState): Report {
  const c = dataOf(s)
  const share = (all: { id: string; key: boolean }[], got: string[]) => {
    const key = all.filter((x) => x.key)
    return key.filter((x) => got.includes(x.id)).length / Math.max(1, key.length)
  }
  const missedH = c.history.filter((x) => x.key && !s.asked.includes(x.id))
  const missedE = c.exam.filter((x) => x.key && !s.tested.includes(x.id))
  const questions = c.steps.filter((q) => q.ask).length + 1
  const mean = s.hands.length ? s.hands.reduce((a, b) => a + b, 0) / s.hands.length : 0
  const parts = [
    { label: 'History', of: 15, points: 15 * share(c.history, s.asked), tip: missedH.length ? `You did not ask: "${missedH[0].ask}"` : 'You asked everything that mattered.' },
    { label: 'Examination', of: 15, points: 15 * share(c.exam, s.tested), tip: missedE.length ? `Missing: ${missedE[0].test.toLowerCase()}` : 'A complete examination.' },
    { label: 'Diagnosis', of: 20, points: Math.max(0, 20 - 8 * s.wrongDx), tip: s.wrongDx ? 'Read the findings together before you decide.' : 'Right the first time.' },
    { label: 'Decisions', of: 15, points: Math.max(0, 15 * (1 - s.wrongAsk / (questions + 1))), tip: s.wrongAsk ? 'Go over the reasons behind the plan.' : 'Safe decisions.' },
    { label: 'Instruments', of: 15, points: Math.max(0, 15 * (1 - s.wrongTool / c.steps.length)), tip: s.wrongTool ? 'Learn what each instrument is for.' : 'Every instrument was right.' },
    { label: 'Handling', of: 20, points: Math.max(0, 20 * mean - Math.min(8, s.slips * 1.5)), tip: s.slips ? `${s.slips} ${s.slips === 1 ? 'slip' : 'slips'} outside the working area.` : mean < 0.85 ? 'Mind the times and the amounts.' : 'Steady hands.' },
  ].map((x) => ({ ...x, points: Math.round(x.points) }))
  const total = parts.reduce((a, b) => a + b.points, 0)
  return { parts, total, grade: gradeOf(total) }
}

/** The patient for a session: the least-treated case of its subjects. */
export function caseFor(subjects: readonly SubjectId[], treated: readonly string[]): DentalCase | null {
  const mine = CASES.filter((c) => (subjects as readonly string[]).includes(c.subject))
  const times = (c: DentalCase) => treated.filter((t) => t === c.id).length
  return mine.length ? mine.reduce((a, b) => (times(b) < times(a) ? b : a)) : null
}
