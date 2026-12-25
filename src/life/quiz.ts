// A short quiz on one or more subjects, as pure functions.
import type { SubjectId } from '../academics/timetable.ts'
import { shuffled } from '../clinic/engine.ts'
import { QUESTIONS, type QuizItem } from './questions.ts'

export interface QuizState {
  title: string
  kind: 'quiz' | 'exam' | 'study'
  items: { subject: SubjectId; item: QuizItem; options: string[] }[]
  at: number
  /** What she chose for each question so far. */
  chosen: string[]
}

/** `count` questions, spread over the subjects; `turn` moves on through the bank, so the next quiz brings others. */
export function makeQuiz(title: string, kind: QuizState['kind'], subjects: readonly SubjectId[], count: number, turn: number): QuizState {
  const items: QuizState['items'] = []
  for (let i = 0; i < count; i++) {
    const subject = subjects[i % subjects.length]
    const bank = QUESTIONS[subject]
    const item = bank[(turn * Math.ceil(count / subjects.length) + Math.floor(i / subjects.length)) % bank.length]
    items.push({ subject, item, options: shuffled(item.a, `${turn}${item.q}`) })
  }
  return { title, kind, items, at: 0, chosen: [] }
}
export const answered = (q: QuizState): boolean => q.chosen.length > q.at
export const choose = (q: QuizState, option: string): QuizState => (answered(q) || q.at >= q.items.length ? q : { ...q, chosen: [...q.chosen, option] })
export const next = (q: QuizState): QuizState => (answered(q) ? { ...q, at: q.at + 1 } : q)
export const finished = (q: QuizState): boolean => q.at >= q.items.length
export const rightOf = (q: QuizState): number => q.items.filter((x, i) => q.chosen[i] === x.item.a[0]).length
