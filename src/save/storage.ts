// Writes the game to the phone and reads it back. A browser may refuse storage (private mode, no room): the game then goes on unsaved.
import { live } from '@/actions/live'
import { useAcademicStore } from '@/state/useAcademicStore'
import { useCaseStore } from '@/state/useCaseStore'
import { useClinicStore } from '@/state/useClinicStore'
import { useDriveStore } from '@/state/useDriveStore'
import { useLifeStore } from '@/state/useLifeStore'
import { usePlayerStore } from '@/state/usePlayerStore'
import { usePromptStore } from '@/state/usePromptStore'
import { useRouteStore } from '@/state/useRouteStore'
import { useRoutineStore } from '@/state/useRoutineStore'
import { rigOrder } from '@/world/rigOrder'
import { SAVE_KEY, SAVE_VERSION, parseSave, type SaveData } from './save'

/** The test addresses (?at=, ?routine= …) are not somebody's game: they never write, unless ?save=1 says so. */
const QUERY = new URLSearchParams(window.location.search)
export const SAVING = [...QUERY.keys()].every((k) => k === 'debug' || k === 'save') || QUERY.get('save') === '1'

export function loadSave(): SaveData | null {
  try {
    return parseSave(window.localStorage.getItem(SAVE_KEY))
  } catch {
    return null
  }
}
export function eraseSave(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY)
  } catch {
    /* nothing to erase */
  }
}

/** True when nothing is half done: no action, no lecture, no patient, no quiz, no night. */
const settled = (): boolean => {
  const life = useLifeStore.getState()
  return life.on && live.id === null && !usePromptStore.getState().busy && !useAcademicStore.getState().pending && !useCaseStore.getState().now && (!life.panel || life.panel.kind === 'phone') && usePlayerStore.getState().active
}

export function collect(): SaveData {
  const { routine } = useRoutineStore.getState()
  const a = useAcademicStore.getState()
  const route = useRouteStore.getState()
  const p = usePlayerStore.getState()
  const { week, needs, money, did, bag, knowledge, quizzes, attended, turn } = useLifeStore.getState()
  return {
    v: SAVE_VERSION, savedAt: Date.now(), day: a.day, routine, record: a.record, arrivedAt: route.arrivedAt, enteredAt: route.enteredAt,
    prep: [...useClinicStore.getState().prep], cases: useCaseStore.getState().records,
    life: { week, needs, money, did, bag, knowledge, quizzes, attended, turn },
    player: { x: p.x, z: p.z, heading: rigOrder.heading }, car: { ...rigOrder.car }, driving: useDriveStore.getState().driving,
  }
}

/** Saves if this is a good moment; says whether it did. */
export function saveNow(): boolean {
  if (!SAVING || !settled()) return false
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(collect()))
    return true
  } catch {
    return false
  }
}

/** Puts a saved game into the stores (where she and the car stand is read by the scene). */
export function restore(s: SaveData): void {
  useAcademicStore.setState({ day: s.day, record: s.record, pending: null })
  useRoutineStore.setState({ routine: s.routine, toast: null })
  useRouteStore.setState({ arrivedAt: s.arrivedAt, enteredAt: s.enteredAt })
  useClinicStore.setState({ prep: s.prep })
  useCaseStore.setState({ now: null, watching: false, sessionId: null, records: s.cases })
  useLifeStore.setState({ ...s.life, on: true, panel: null, quiz: null })
}
