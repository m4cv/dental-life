// The morning routine, as plain data and pure functions (no React, no three.js).
import type { Gesture } from '../character/animations/pose.ts'
import { SPOTS, type ClinicStepId, type HallSeatId, type SeatId, type Spot, type StepId } from './homeLayout.ts'

export interface RoutineStep {
  id: StepId
  /** Checklist wording. */
  label: string
  /** Text on the Interact button. */
  prompt: string
  /** How long the action takes. */
  seconds: number
  /** Minutes the clock advances when it is done. */
  minutes: number
  gesture: Gesture
}

/** In the order she does them: one at a time, the next one is offered when the last is done. */
export const ROUTINE_STEPS: RoutineStep[] = [
  { id: 'brush', label: 'Brush your teeth', prompt: 'Brush teeth', seconds: 9, minutes: 4, gesture: 'brush' },
  { id: 'eat', label: 'Have breakfast', prompt: 'Have breakfast', seconds: 14, minutes: 12, gesture: 'eat' },
  { id: 'dress', label: 'Put on your coat', prompt: 'Put on your coat', seconds: 8, minutes: 5, gesture: 'dress' },
  { id: 'mirror', label: 'Check your look', prompt: 'Check mirror', seconds: 5, minutes: 6, gesture: 'mirror' },
  { id: 'pack', label: 'Pack your notebook', prompt: 'Pack notebook', seconds: 6.5, minutes: 3, gesture: 'pack' },
]

/** What opening the front door looks like. */
export const DOOR_ACTION = { seconds: 2, gesture: 'open' as Gesture }

/** True for the spots of the morning at home (a routine step or the front door). */
export function isHomeSpotId(id: Spot['id']): id is StepId | 'door' {
  return id === 'door' || ROUTINE_STEPS.some((s) => s.id === id)
}

/** True for a seat where a session is attended: a lecture hall's or the clinic stool. */
export function isSeatId(id: Spot['id']): id is SeatId {
  return id === 'seat-hall1' || id === 'seat-hall2' || id === 'seat-clinic'
}

/** True for the seat of a lecture hall. */
export function isHallSeatId(id: Spot['id']): id is HallSeatId {
  return id === 'seat-hall1' || id === 'seat-hall2'
}

/** True for the three things done before a clinic session. */
export function isClinicStepId(id: Spot['id']): id is ClinicStepId {
  return id === 'wash' || id === 'mask' || id === 'gloves'
}

/** How long the action at a spot lasts and which gesture it plays (the morning's spots only; seats are in academics/). */
export function actionFor(spot: Spot): { seconds: number; gesture: Gesture } {
  if (!isHomeSpotId(spot.id)) throw new Error(`${spot.id} is not a spot of the morning`)
  return spot.id === 'door' ? DOOR_ACTION : stepById(spot.id)
}

/** 06:30. */
export const START_MINUTES = 6 * 60 + 30

export interface RoutineState {
  done: StepId[]
  minutes: number
  doorOpen: boolean
  /** Friday: no coat and no bag today. */
  free?: boolean
}

/** The steps of this morning: on a free day she needs neither the coat nor the notebook. */
export const stepsFor = (s: RoutineState): RoutineStep[] => (s.free ? ROUTINE_STEPS.filter((x) => x.id !== 'dress' && x.id !== 'pack') : ROUTINE_STEPS)

export function initialRoutine(): RoutineState {
  return { done: [], minutes: START_MINUTES, doorOpen: false }
}

export function stepById(id: StepId): RoutineStep {
  const s = ROUTINE_STEPS.find((x) => x.id === id)
  if (!s) throw new Error(`unknown step ${id}`)
  return s
}

export function completeStep(s: RoutineState, id: StepId): RoutineState {
  if (s.done.includes(id)) return s
  return { ...s, done: [...s.done, id], minutes: s.minutes + stepById(id).minutes }
}

/** The step she is at, or null when the morning is done. */
export const nextStep = (s: RoutineState): RoutineStep | null => stepsFor(s).find((x) => !s.done.includes(x.id)) ?? null

export function routineComplete(s: RoutineState): boolean {
  return stepsFor(s).every((step) => s.done.includes(step.id))
}

/** The door only opens once everything is done. */
export function openDoor(s: RoutineState): RoutineState {
  return routineComplete(s) ? { ...s, doorOpen: true } : s
}

export function formatClock(minutes: number): string {
  const m = Math.floor(minutes) % (24 * 60)
  const hh = String(Math.floor(m / 60)).padStart(2, '0')
  const mm = String(m % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

// ---------------------------------------------------------------------------------------------
// What the Interact button offers at a spot.
// ---------------------------------------------------------------------------------------------

export interface Prompt {
  /** The spot it belongs to, or `car` for the Get in / Get out button. */
  id: Spot['id'] | 'car'
  label: string
  /** False = shown greyed out with `note` (the front door before the routine is finished). */
  enabled: boolean
  note?: string
}

/** The spot whose reach contains (x, z); the nearest one wins. */
export function nearestSpot(x: number, z: number, spots: readonly Spot[] = SPOTS): Spot | null {
  let best: Spot | null = null
  let bestD = Infinity
  for (const s of spots) {
    const d = Math.hypot(s.x - x, s.z - z)
    if (d <= s.radius && d < bestD) {
      best = s
      bestD = d
    }
  }
  return best
}

/** The button for a spot, or null when there is nothing left to do there. */
export function promptFor(spot: Spot, s: RoutineState): Prompt | null {
  if (spot.id === 'door') {
    if (s.doorOpen) return null
    if (routineComplete(s)) return { id: 'door', label: 'Leave home', enabled: true }
    return {
      id: 'door',
      label: 'Leave home',
      enabled: false,
      note: `First: ${(nextStep(s)?.label ?? '').toLowerCase()} (${s.done.length} of ${stepsFor(s).length} done)`,
    }
  }
  if (!isHomeSpotId(spot.id)) return null
  // one thing at a time: only the step she is at has a button
  if (s.doorOpen || nextStep(s)?.id !== spot.id) return null
  return { id: spot.id, label: stepById(spot.id).prompt, enabled: true }
}
