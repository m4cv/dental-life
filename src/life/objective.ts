// What she does NOW: always one thing, in the order of a real day, with the place where it is done. Pure (no React, no three.js), so
// scripts/test-objective.mjs can live whole weeks with it. The card on the left says it, the pin and the dots on the floor show it.
import { nextSession, type AttendanceRecord } from '../academics/attendance.ts'
import { isClinicSession, nextPrepStep } from '../academics/clinic.ts'
import { PLACE_NAMES, PLACE_ROOM, formatTime, sessionTitle, type DayId } from '../academics/timetable.ts'
import { spotById, type ClinicStepId, type Spot, type StepId } from '../home/homeLayout.ts'
import { nextStep, stepsFor, type RoutineState } from '../home/routine.ts'
import { WORLD_COLLIDERS, atUniversity, worldZoneAt } from '../streets/routeLayout.ts'
import { CLINIC_PREP, CLINIC_SEAT, FLOOR_Y, LECTURE_SEATS, UNI } from '../university/uniLayout.ts'
import { makeWalk, type Point, type Way } from '../map/walk.ts'
import { wayTo } from '../map/places.ts'
import { BEDTIME, SHOPS, isOpen } from './life.ts'
import { LIFE_SPOTS } from './places.ts'

export interface Facts {
  x: number
  z: number
  driving: boolean
  car: Point & { heading: number }
  routine: RoutineState
  day: DayId
  record: AttendanceRecord
  prep: readonly ClinicStepId[]
  did: readonly string[]
  energy: number
  money: number
}
/** Which card guides her there: its own (`task`), or that of the drive, the classes or the way home. */
export type GuideKind = 'task' | 'drive' | 'enter' | 'class' | 'home'
export interface Objective {
  id: string
  icon: string
  text: string
  /** The place, in a few words. */
  where: string
  kind: GuideKind
  /** Third of six things of the morning. */
  step?: [number, number]
  /** Where the pin hangs (its height is over the floor there), and where she stands for it. */
  pin: { x: number; y: number; z: number } | null
  stand: Point | null
}

const life = (id: Spot['id']): Spot => LIFE_SPOTS.find((s) => s.id === id) as Spot

const MORNING: Record<StepId | 'door', { icon: string; where: string; pin: [number, number, number] }> = {
  brush: { icon: '🦷', where: 'Bathroom, at the basin', pin: [6.7, 1.45, -7.62] },
  eat: { icon: '🍳', where: 'Dining table, your chair', pin: [4.3, 1.25, -8.16] },
  dress: { icon: '🥼', where: 'Bedroom, the white wardrobe', pin: [4.9, 1.75, -5.75] },
  mirror: { icon: '✨', where: 'Bedroom, the dressing table', pin: [4.79, 1.55, -3.05] },
  pack: { icon: '📓', where: 'Dining table, the far end', pin: [3.05, 1.35, -8.4] },
  door: { icon: '🚪', where: 'Living room, the front door', pin: [2.5, 1.7, 0] },
}

const CLINIC_DO: Record<ClinicStepId, { icon: string; text: string }> = {
  wash: { icon: '🧼', text: 'Wash your hands' },
  mask: { icon: '😷', text: 'Put on a mask' },
  gloves: { icon: '🧤', text: 'Put on gloves' },
}

/** Where she stands to get into the car: at the driver's door, on its left. */
export const driverDoor = (c: Point & { heading: number }): Point => ({ x: c.x + Math.cos(c.heading) * 1.55, z: c.z - Math.sin(c.heading) * 1.55 })

/** Time to be at home: the afternoon, or as soon as nothing is left to attend. */
export const homeTime = (f: Pick<Facts, 'day' | 'record' | 'routine'>): boolean =>
  f.routine.minutes >= 14 * 60 || nextSession(f.day, f.routine.minutes, f.record) === null
/** Dinner is ready from half past five. */
export const DINNER_FROM = 17 * 60 + 30
/** How long she rests on the sofa: when the studying is done, until dinner is ready; after dinner, until it is time for bed. */
export const restMinutes = (did: readonly string[], now: number): number => Math.max(45, did.includes('dinner') ? 21 * 60 + 30 - now : did.includes('study') ? DINNER_FROM - now : 0)
const rests = (did: readonly string[]) => did.filter((d) => d.startsWith('sofa-')).length
export const canRest = (did: readonly string[], now: number): boolean => now < 23 * 60 && rests(did) < 4

/** The evening at home, one thing after the other. */
function evening(f: Facts): Objective {
  const now = f.routine.minutes
  const at = (id: Spot['id'], icon: string, text: string, where: string, pin: [number, number, number]): Objective => {
    const s = life(id)
    return { id, icon, text, where, kind: 'task', pin: { x: pin[0], y: pin[1], z: pin[2] }, stand: { x: s.x, z: s.z } }
  }
  const sofa = (text: string) => at('sofa', '📺', text, 'Living room, the sofa', [0.6, 1.3, -2.4])
  if (!f.did.includes('study') && f.energy >= 12 && now < 22 * 60) return at('study', '📖', 'Study for tomorrow', 'Dining table, the first chair', [3.1, 1.3, -8.1])
  if (!f.did.includes('dinner')) {
    if (now >= DINNER_FROM) return at('dinner', '🍲', 'Have dinner', 'Dining table, your chair', [4.3, 1.25, -8.16])
    if (canRest(f.did, now)) return sofa('Rest until dinner')
  }
  const after = f.did.slice(f.did.indexOf('dinner') + 1).some((d) => d.startsWith('sofa-'))
  if ((now < 21 * 60 && !after && canRest(f.did, now)) || now < BEDTIME) return sofa('Rest and watch TV')
  return at('bed', '🌙', 'Go to sleep', 'Bedroom, your bed', [5.6, 1.3, -4.45])
}

/** The one thing to do now. */
export function objectiveOf(f: Facts): Objective {
  const { routine: r, did } = f
  const now = r.minutes
  const steps = stepsFor(r)
  if (!r.doorOpen) {
    const s = nextStep(r)
    const id = s?.id ?? 'door'
    const m = MORNING[id]
    const spot = spotById(id)
    return {
      id, icon: m.icon, text: s?.label ?? (r.free ? 'Go out' : 'Leave for university'), where: m.where, kind: 'task',
      step: [steps.filter((q) => r.done.includes(q.id)).length + 1, steps.length + 1],
      pin: { x: m.pin[0], y: m.pin[1], z: m.pin[2] }, stand: { x: spot.x, z: spot.z },
    }
  }
  const zone = worldZoneAt(f.x, f.z)
  const campus = atUniversity(f.x, f.z)
  const home = zone === 'home' || zone === 'yard'
  const next = nextSession(f.day, now, f.record)
  const carNear = Math.hypot(f.car.x - f.x, f.car.z - f.z) < 90
  const car = (where: string): Objective => ({ id: 'car', icon: '🚗', text: 'Get in your car', where, kind: 'task', pin: { x: f.car.x, y: 2.1, z: f.car.z }, stand: driverDoor(f.car) })
  const spotTask = (id: Spot['id'], icon: string, text: string, where: string): Objective => {
    const s = life(id)
    const ahead = id.startsWith('talk-') ? 0.9 : 0.7
    return { id, icon, text, where, kind: 'task', pin: { x: s.x + Math.sin(s.heading) * ahead, y: 2.05, z: s.z + Math.cos(s.heading) * ahead }, stand: { x: s.x, z: s.z } }
  }
  const lunch = campus && !did.includes('lunch') && now >= 11 * 60 && isOpen('kiosk', now) && f.money >= 1500
  const kiosk = () => spotTask('shop-kiosk', '🥪', 'Have lunch', 'The kiosk in the courtyard')

  if (next) {
    if (!campus) {
      if (f.driving || !carNear) return { id: 'drive', icon: '🎓', text: f.driving ? 'Drive to the university' : 'Go to the university', where: `${sessionTitle(next)} at ${formatTime(next.start)}`, kind: 'drive', pin: { x: UNI.gate.cx, y: 4, z: UNI.compound.z1 }, stand: null }
      return car('In the lane, by your gate')
    }
    if (f.driving) return { id: 'park', icon: '🅿️', text: 'Park and get out', where: 'In front of the main entrance', kind: 'enter', pin: { x: -160, y: 3, z: -468 }, stand: { x: -160, z: -468 } }
    if (zone === 'university') return { id: 'enter', icon: '🎓', text: 'Go inside', where: 'Up the steps, the main entrance', kind: 'enter', pin: { x: -160, y: 2.6, z: -475 }, stand: { x: -160, z: -480 } }
    // a long break between two sessions is for eating
    if (lunch && next.start - now >= 25) return kiosk()
    const clinic = isClinicSession(next)
    const prep = clinic ? nextPrepStep(f.prep) : null
    if (prep) {
      const p = CLINIC_PREP[prep.id]
      return { id: `prep-${prep.id}`, ...CLINIC_DO[prep.id], where: 'Dental clinic, the counter', kind: 'class', pin: { x: p.x, y: 1.75, z: p.z + 0.4 }, stand: { x: p.x, z: p.z } }
    }
    const room = PLACE_ROOM[next.place]
    const seat = clinic ? CLINIC_SEAT : room ? LECTURE_SEATS[room] : null
    return {
      id: `class-${next.id}`, icon: clinic ? '🦷' : '🎓', text: sessionTitle(next), where: `${PLACE_NAMES[next.place]} · ${formatTime(next.start)}`, kind: 'class',
      pin: seat ? { x: seat.x, y: 1.75, z: seat.z } : null, stand: seat ? { x: seat.x, z: seat.z } : null,
    }
  }
  if (campus) {
    if (!f.driving) {
      if (lunch) return kiosk()
      if (!did.includes('friend') && now < 18 * 60) return spotTask('talk-friend', '💬', 'Talk to Noor', 'Your friend, in the courtyard')
      if (carNear) return car('Where you parked it')
    }
    return { id: 'home', icon: '🏠', text: f.driving ? 'Drive home' : 'Go home', where: 'Out of the gate, then left', kind: 'home', pin: null, stand: null }
  }
  if (f.day === 'fri' && !did.includes('out') && now < 20 * 60 && isOpen('market', now) && f.money >= SHOPS.market.goods[0].price) {
    return spotTask('shop-market', '🛒', 'Go out and buy something nice', 'Al-Noor Grocery, Ninety Street')
  }
  if (home) return evening(f)
  // the car stands somewhere in town: she does not leave it there
  if (!f.driving && carNear && Math.hypot(f.car.x - 2.5, f.car.z - 7.6) > 45) return car('Where you parked it')
  const lane = Math.hypot(f.x - 2.5, f.z - 7.6) < 16
  return { id: 'home', icon: '🏠', text: f.driving && lane ? 'Park and get out' : f.driving ? 'Drive home' : 'Go home', where: lane ? 'Your gate is right here' : 'Back along Ninety Street', kind: 'home', pin: { x: 2.5, y: 2.6, z: 4.6 }, stand: { x: 2.5, z: 2.4 } }
}

// ---- the way there on foot ----
/** The way round the clerk's desk is only 70 cm wide, too narrow for the grid of the campus: there the desk counts as a little shorter. */
const CAMPUS = WORLD_COLLIDERS.map((c) => (c.kind === 'box' && Math.abs(c.x + 141.1) < 0.01 && Math.abs(c.z + 483.75) < 0.01 ? { ...c, hw: c.hw - 0.2 } : c))
const AREAS = [
  makeWalk({ minX: -1.8, maxX: 17, minZ: -10.4, maxZ: 11 }, WORLD_COLLIDERS, 0.15),
  makeWalk({ minX: UNI.compound.x0, maxX: UNI.compound.x1, minZ: UNI.compound.z0, maxZ: UNI.compound.z1 + 2 }, CAMPUS, 0.25),
]
/** The way to where she stands for it: round the furniture where the area is known, along the streets otherwise. */
export function wayFor(f: Pick<Facts, 'x' | 'z'>, o: Objective): Way | null {
  if (!o.stand) return null
  const here = { x: f.x, z: f.z }
  for (const a of AREAS) {
    const w = a.way(here, o.stand)
    if (w) return w
  }
  const w = wayTo(f.x, f.z, o.stand)
  // out of the house first: the street line knows nothing of walls
  const out = AREAS[0].has(f.x, f.z) ? AREAS[0].way(here, { x: 2.5, z: 7.4 }) : null
  if (out && out.length > 2) return { points: out.points, length: out.length + w.remaining }
  return { points: [here, w.aim], length: w.remaining }
}
/** How high the floor is where a pin hangs. */
export const pinFloor = (x: number, z: number): number => (atUniversity(x, z) && z < -474 ? FLOOR_Y : 0)
