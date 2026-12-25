import { create } from 'zustand'
import { ROUTINE_STEPS, completeStep, initialRoutine, isHomeSpotId, openDoor, routineComplete, stepById, stepsFor, type RoutineState } from '@/home/routine'
import type { Spot } from '@/home/homeLayout'

interface Toast {
  /** Changes with every toast so the HUD can restart its fade timer. */
  id: number
  text: string
}

interface RoutineStore {
  routine: RoutineState
  toast: Toast | null
  /** Starts the morning again (a new game, or a new day; `free`: a day without classes). */
  reset: (free?: boolean) => void
  /** Called when an action at `spot` has finished. */
  finish: (spot: Spot['id']) => void
  /** Testing aid (?routine=done): the whole morning already done and the front door open. */
  skipToDoor: () => void
  /** The clock moves on while she travels (Stage 7). Only once the front door is open: indoors the steps set the time. */
  advance: (minutes: number) => void
  /** The clock moves on to a later time (a lecture runs to its end, Stage 9). Never backwards. */
  advanceTo: (minutes: number) => void
  /** A short message at the top of the screen. */
  say: (text: string) => void
}

let toastId = 0
const toast = (text: string): Toast => ({ id: ++toastId, text })

export const useRoutineStore = create<RoutineStore>()((set, get) => ({
  routine: initialRoutine(),
  toast: null,
  reset: (free = false) => set({ routine: { ...initialRoutine(), free }, toast: null }),
  advance: (minutes) => {
    const { routine } = get()
    if (!routine.doorOpen || !(minutes > 0)) return
    set({ routine: { ...routine, minutes: routine.minutes + minutes } })
  },
  advanceTo: (minutes) => {
    const { routine } = get()
    if (!(minutes > routine.minutes)) return
    set({ routine: { ...routine, minutes } })
  },
  say: (text) => set({ toast: toast(text) }),
  skipToDoor: () => {
    const all = ROUTINE_STEPS.reduce((r, s) => completeStep(r, s.id), initialRoutine())
    set({ routine: openDoor(all), toast: null })
  },
  finish: (spot) => {
    if (!isHomeSpotId(spot)) return
    const { routine } = get()
    if (spot === 'door') {
      set({ routine: openDoor(routine), toast: toast('The door is open. The neighbourhood is waiting.') })
      return
    }
    const next = completeStep(routine, spot)
    if (next === routine) return
    const step = stepById(spot)
    const left = stepsFor(next).length - next.done.length
    set({
      routine: next,
      toast: toast(routineComplete(next) ? `${step.label} — done. Head for the front door.` : `${step.label} — done. ${left} to go.`),
    })
  },
}))
