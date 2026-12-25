// The way back home from the university (Stage 12): the same streets in the other lanes. Pure functions, like routeLayout.ts.
import { BOULEVARD } from '../street/streetLayout.ts'
import { ISLAND, PLAZA, RING_R, SHAAB, UNI, atUniversity } from './routeLayout.ts'

const GATE_Z = UNI.compound.z1
const eastLane = SHAAB.z0 + SHAAB.z1 - SHAAB.laneZ
const southLane = (BOULEVARD.carriageW[0] + BOULEVARD.carriageW[1]) / 2
const ring = (deg: number): [number, number] => [ISLAND.x + RING_R * Math.sin((deg * Math.PI) / 180), ISLAND.z + RING_R * Math.cos((deg * Math.PI) / 180)]

export const HOME_ROUTE: [number, number][] = [
  [UNI.gate.cx, UNI.arrival.z],
  [UNI.gate.cx, eastLane],
  [60, eastLane],
  // counter-clockwise from the west side to the south exit
  ...[292, 306, 320, 334].map(ring),
  [southLane, PLAZA.z1 + 9],
  [southLane, 7.6],
  [2.5, 7.6],
]
const LEGS: number[] = [0]
for (let i = 1; i < HOME_ROUTE.length; i++) LEGS.push(LEGS[i - 1] + Math.hypot(HOME_ROUTE[i][0] - HOME_ROUTE[i - 1][0], HOME_ROUTE[i][1] - HOME_ROUTE[i - 1][1]))
export const HOME_LENGTH = LEGS[LEGS.length - 1]

function along(s: number): [number, number] {
  const t = Math.max(0, Math.min(HOME_LENGTH, s))
  let i = 1
  while (i < HOME_ROUTE.length - 1 && LEGS[i] < t) i++
  const k = (t - LEGS[i - 1]) / (LEGS[i] - LEGS[i - 1] || 1)
  return [HOME_ROUTE[i - 1][0] + (HOME_ROUTE[i][0] - HOME_ROUTE[i - 1][0]) * k, HOME_ROUTE[i - 1][1] + (HOME_ROUTE[i][1] - HOME_ROUTE[i - 1][1]) * k]
}
function project(x: number, z: number): { s: number; off: number } {
  let best = { s: 0, off: Infinity }
  for (let i = 1; i < HOME_ROUTE.length; i++) {
    const [ax, az] = HOME_ROUTE[i - 1]
    const dx = HOME_ROUTE[i][0] - ax
    const dz = HOME_ROUTE[i][1] - az
    const len2 = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2))
    const off = Math.hypot(x - (ax + dx * t), z - (az + dz * t))
    if (off < best.off) best = { s: LEGS[i - 1] + t * Math.sqrt(len2), off }
  }
  return best
}
const STEPS: { s: number; text: string }[] = [
  { s: 0, text: 'Out of the gate, then left onto Al-Shaab Street' },
  { s: LEGS[1] - 4, text: 'Straight on to the roundabout' },
  { s: LEGS[2] - 40, text: 'Roundabout: take the first exit, Ninety Street' },
  { s: LEGS[6], text: 'South on Ninety Street' },
  { s: LEGS[8] - 60, text: 'Your lane is on the right' },
  { s: LEGS[8] - 2, text: 'Home is on the right' },
]
/** The point to head for, the metres left and what to do, from anywhere outside on the way home. */
export function guideHome(x: number, z: number): { aim: { x: number; z: number }; remaining: number; text: string } {
  const fix = project(x, z)
  const remaining = Math.max(0, HOME_LENGTH - fix.s) + fix.off
  // in the forecourt the gate comes first
  const [ax, az] = atUniversity(x, z) && z < GATE_Z - 6 ? [UNI.gate.cx, GATE_Z] : remaining < 14 ? [2.5, 2] : along(fix.s + 18)
  let text = STEPS[0].text
  for (const q of STEPS) if (fix.s >= q.s) text = q.text
  return { aim: { x: ax, z: az }, remaining, text }
}
