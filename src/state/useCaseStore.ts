import { create } from 'zustand'
import { play } from '@/audio/sound'
import { sessionById } from '@/academics/timetable'
import { caseFor, dataOf, finishWork, progress, report, startCase, type CaseState } from '@/clinic/engine'

/** A finished patient, for the grade book. */
export interface CaseRecord {
  caseId: string
  sessionId: string
  total: number
}

interface CaseStore {
  /** The patient in her chair now. */
  now: CaseState | null
  sessionId: string | null
  /** She only watches today: the session runs by itself, without a mark. */
  watching: boolean
  records: CaseRecord[]
  /** She sat down for a clinic session. */
  open: (sessionId: string) => void
  /** Moves the case on with one of the functions of clinic/engine.ts. */
  play: (move: (s: CaseState) => CaseState) => void
  /** The instrument work of the running step is over. */
  worked: (quality: number, slips: number) => void
  watch: () => void
  /** The report is read: the mark is written down and the patient goes home. */
  close: () => void
  reset: () => void
}

/** ?cases=off: clinic sessions run by themselves (for tests of the timetable). */
const OFF = new URLSearchParams(window.location.search).get('cases') === 'off'
/** ?case=<id>: that patient comes, whatever the session (to look at a case). */
const WANTED = new URLSearchParams(window.location.search).get('case')

export const useCaseStore = create<CaseStore>()((set, get) => ({
  now: null,
  sessionId: null,
  watching: false,
  records: [],
  open: (sessionId) => {
    const s = sessionById(sessionId)
    const c = s && !OFF ? caseFor(s.subjects, get().records.map((r) => r.caseId)) : null
    set({ now: c ? startCase(WANTED ?? c.id) : null, sessionId, watching: false })
  },
  play: (move) => {
    const { now } = get()
    if (!now) return
    const next = move(now)
    if (next === now) return
    if (next.note && next.note !== now.note) play(next.note.good ? 'good' : 'bad')
    set({ now: next })
  },
  worked: (quality, slips) => get().play((s) => finishWork(s, quality, slips)),
  watch: () => set({ now: null, watching: true }),
  close: () => {
    const { now, sessionId, records } = get()
    if (!now || !sessionId || now.phase !== 'report') return
    set({ now: null, records: [...records, { caseId: now.id, sessionId, total: report(now).total }] })
  },
  reset: () => set({ now: null, sessionId: null, watching: false, records: [] }),
}))

/** How far the running case is (0..1), or null when no patient is being treated. */
export const caseProgress = (): number | null => {
  const { now } = useCaseStore.getState()
  return now ? progress(now) : null
}
/** The patient lying in her chair (also while she watches). */
export const patientLook = (s: CaseStore): 'man' | 'woman' | 'abaya' | null => (s.now ? dataOf(s.now).patient.look : null)

// for the test scripts: the running case can be read and moved from the page
;(window as unknown as { __case?: unknown }).__case = useCaseStore
