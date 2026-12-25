// The other cars and the people on the pavements (Stage 14), as pure functions: closed loops they never leave, speeds that suit the
// bends, and stopping for whatever is in front of them. No three.js: scripts/test-traffic.mjs drives them for an hour.
import { ISLAND, PLAZA, RING_R, SHAAB } from '../streets/routeLayout.ts'

type P = [number, number]
export interface Track {
  /** Points every half metre or so. */
  x: Float32Array
  z: Float32Array
  heading: Float32Array
  /** The speed that suits the bend here (m/s). */
  limit: Float32Array
  length: number
  step: number
  closed: boolean
}

/** Evenly spaced points along a line of corners, with corners softened, headings and speed limits. */
export function makeTrack(corners: P[], closed: boolean, cruise: number): Track {
  let pts = corners.map((p) => [...p] as P)
  for (let k = 0; k < 3; k++) {
    const out: P[] = []
    const n = pts.length
    if (!closed) out.push(pts[0])
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [ax, az] = pts[i]
      const [bx, bz] = pts[(i + 1) % n]
      out.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75])
    }
    if (!closed) out.push(pts[n - 1])
    pts = out
  }
  if (closed) pts.push(pts[0])
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const length = cum[cum.length - 1]
  const n = Math.max(2, Math.round(length / 0.5))
  const step = length / n
  const t: Track = { x: new Float32Array(n + 1), z: new Float32Array(n + 1), heading: new Float32Array(n + 1), limit: new Float32Array(n + 1), length, step, closed }
  let j = 1
  for (let i = 0; i <= n; i++) {
    const s = i * step
    while (j < cum.length - 1 && cum[j] < s) j++
    const k = (s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1)
    t.x[i] = pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * k
    t.z[i] = pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * k
  }
  const at = (i: number) => (closed ? ((i % n) + n) % n : Math.max(0, Math.min(n, i)))
  for (let i = 0; i <= n; i++) t.heading[i] = Math.atan2(t.x[at(i + 2)] - t.x[at(i - 2)], t.z[at(i + 2)] - t.z[at(i - 2)])
  for (let i = 0; i <= n; i++) {
    // look a little ahead: brake before the bend, not in it
    let turn = 0
    for (let k = 0; k < 24; k += 4) {
      const d = t.heading[at(i + k + 4)] - t.heading[at(i + k)]
      turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / (4 * step))
    }
    t.limit[i] = Math.min(cruise, Math.max(3, Math.sqrt(2.6 / Math.max(turn, 1e-4))))
  }
  return t
}

const ring = (deg: number): P => [ISLAND.x + RING_R * Math.sin((deg * Math.PI) / 180), ISLAND.z + RING_R * Math.cos((deg * Math.PI) / 180)]
const arc = (from: number, to: number, by: number): P[] => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => ring(from + i * by))
const NB = 83.4
const SB = 74.6
const EB = SHAAB.z0 + SHAAB.z1 - SHAAB.laneZ

/** Ninety Street: north to the roundabout, round it, and south again; it turns in the gap of the median by the home lane. */
export const LOOP_NINETY = makeTrack([[NB, 0], [NB, PLAZA.z1 + 8], ...arc(34, 326, 24), [SB, PLAZA.z1 + 8], [SB, 0], [SB + 0.6, 3.4], [77.2, 5.4], [80.8, 5.4], [NB - 0.6, 3.4]], true, 8.6)
/** Al-Shaab Street: west, round at its far end, east again and once round the island. */
export const LOOP_SHAAB = makeTrack([[56, SHAAB.laneZ], [-216, SHAAB.laneZ], [-220, SHAAB.laneZ + 0.8], [-222.5, -420], [-220, EB - 0.8], [-216, EB], [56, EB], ...arc(296, 604, 22)], true, 8.6)

export interface Mover {
  track: Track
  s: number
  v: number
  x: number
  z: number
  heading: number
  /** Metres to the left of its line (it goes round a parked car). */
  side: number
  /** Seconds it has been standing behind something, and seconds it still ignores other traffic. */
  waited: number
  bold: number
  color: number
}
export interface Obstacle {
  x: number
  z: number
  r: number
  /** It has been left standing: cars go round it. */
  parked?: boolean
}

export function makeCars(perNinety = 6, perShaab = 3): Mover[] {
  const out: Mover[] = []
  const add = (track: Track, n: number) => {
    for (let i = 0; i < n; i++) out.push({ track, s: (track.length * (i + 0.35)) / n, v: 6, x: 0, z: 0, heading: 0, side: 0, waited: 0, bold: 0, color: out.length })
  }
  add(LOOP_NINETY, perNinety)
  add(LOOP_SHAAB, perShaab)
  for (const m of out) settle(m)
  return out
}

function settle(m: Mover): number {
  const t = m.track
  const i = Math.min(t.x.length - 1, Math.floor(m.s / t.step))
  m.heading = t.heading[i]
  m.x = t.x[i] + Math.cos(m.heading) * m.side
  m.z = t.z[i] - Math.sin(m.heading) * m.side
  return i
}

/** One step for all cars. `things` are the player, her car and the people on the road. */
export function driveCars(cars: Mover[], things: readonly Obstacle[], dt: number): void {
  for (const m of cars) {
    const i = Math.min(m.track.x.length - 1, Math.floor(m.s / m.track.step))
    let goal = m.track.limit[i]
    const fx = Math.sin(m.heading)
    const fz = Math.cos(m.heading)
    const reach = 5.2 + m.v * 1.15
    let blocked = false
    let around = false
    const see = (x: number, z: number, r: number): number => {
      const dx = x - m.x
      const dz = z - m.z
      const ahead = dx * fx + dz * fz
      const off = Math.abs(dx * fz - dz * fx)
      return ahead > 0.5 && ahead < reach + r && off < 1.15 + r ? ahead - r : Infinity
    }
    for (const o of things) {
      const d = see(o.x, o.z, o.r)
      if (d === Infinity) continue
      blocked = true
      if (o.parked) around = true
      goal = Math.min(goal, Math.max(0, (d - 3.4) * 0.9))
    }
    if (m.bold <= 0)
      for (const o of cars) {
        if (o === m) continue
        const d = see(o.x, o.z, 0.9)
        if (d === Infinity) continue
        blocked = true
        goal = Math.min(goal, Math.max(0, (d - 3.6) * 0.9))
      }
    // the roundabout: whoever is on it goes first
    const out = Math.hypot(m.x - ISLAND.x, m.z - ISLAND.z)
    if (out > RING_R + 1.2 && out < RING_R + 9 && (ISLAND.x - m.x) * fx + (ISLAND.z - m.z) * fz > 0) {
      const mine = Math.atan2(m.x - ISLAND.x, m.z - ISLAND.z)
      for (const o of cars) {
        if (o === m || Math.hypot(o.x - ISLAND.x, o.z - ISLAND.z) > RING_R + 1.6) continue
        const behind = (((mine - Math.atan2(o.x - ISLAND.x, o.z - ISLAND.z)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
        if (behind < 1.7 || behind > 5.6) goal = Math.min(goal, Math.max(0, (out - RING_R - 3.2) * 0.9))
      }
    }
    m.bold = Math.max(0, m.bold - dt)
    m.waited = blocked && m.v < 0.4 ? m.waited + dt : 0
    // two that wait for each other: one goes first
    if (m.waited > 3 + (m.color % 5) * 0.7 && !around) {
      m.bold = 2.5
      m.waited = 0
    }
    // a car left standing on the road is passed on the left
    const wantSide = around && m.waited > 1.5 ? 3.1 : m.side
    const clear = !things.some((o) => o.parked && Math.hypot(o.x - m.x, o.z - m.z) < 9)
    m.side += (((clear ? 0 : wantSide) || 0) - m.side) * (1 - Math.exp(-1.3 * dt))
    if (around && m.waited > 1.5) goal = 0.8
    m.v = goal < m.v ? Math.max(goal, m.v - 6.5 * dt) : Math.min(goal, m.v + 2.2 * dt)
    m.s += m.v * dt
    if (m.s >= m.track.length) m.s -= m.track.length
    settle(m)
  }
}

// ---- people on foot ----
export type WalkerLook = 'man' | 'student' | 'abaya'
export interface Walker {
  look: WalkerLook
  track: Track
  s: number
  /** 1 forwards, −1 back along the same way. */
  dir: 1 | -1
  pace: number
  v: number
  x: number
  z: number
  /** Height of the ground (the university's floor is 45 cm up). */
  y: number
  heading: number
  rest: number
}
const BEATS: { look: WalkerLook; pace: number; y?: number; way: P[] }[] = [
  { look: 'man', pace: 1.25, way: [[66.3, -62], [66.3, -8], [66.4, 3.6]] },
  { look: 'abaya', pace: 1.05, way: [[66.4, 12], [66.4, 25]] },
  { look: 'student', pace: 1.3, way: [[91.8, -60], [91.8, 26]] },
  { look: 'man', pace: 1.15, way: [[-18, 6.2], [26, 6.2]] },
  { look: 'abaya', pace: 1.1, way: [[92.4, -190], [92.4, -120]] },
  { look: 'man', pace: 1.3, way: [[65.6, -300], [65.6, -252]] },
  { look: 'man', pace: 1.2, way: [[20, -409.8], [-100, -409.8]] },
  { look: 'student', pace: 1.25, way: [[-120, -429.6], [-150, -429.6]] },
  { look: 'student', pace: 1.2, y: 0.45, way: [[-179, -487.75], [-150.5, -487.75]] },
  { look: 'abaya', pace: 1.0, y: 0.45, way: [[-160.6, -493], [-160.6, -512.4], [-166, -512.4], [-179, -512.2]] },
]
export function makeWalkers(): Walker[] {
  return BEATS.map((b, i) => {
    const track = makeTrack(b.way, false, b.pace)
    const w: Walker = { look: b.look, track, s: track.length * ((i * 0.37) % 1), dir: i % 2 ? 1 : -1, pace: b.pace, v: b.pace, x: 0, z: 0, y: b.y ?? 0, heading: 0, rest: 0 }
    const k = Math.min(track.x.length - 1, Math.floor(w.s / track.step))
    w.x = track.x[k]
    w.z = track.z[k]
    w.heading = track.heading[k] + (w.dir < 0 ? Math.PI : 0)
    return w
  })
}
export function walk(ws: Walker[], you: { x: number; z: number }, dt: number): void {
  for (const w of ws) {
    const fx = Math.sin(w.heading)
    const fz = Math.cos(w.heading)
    const dx = you.x - w.x
    const dz = you.z - w.z
    const ahead = dx * fx + dz * fz
    const near = ahead > -0.1 && ahead < 1.5 && Math.abs(dx * fz - dz * fx) < 0.65
    w.rest = Math.max(0, w.rest - dt)
    const goal = near || w.rest > 0 ? 0 : w.pace
    w.v += (goal - w.v) * (1 - Math.exp(-5 * dt))
    w.s += w.v * w.dir * dt
    if (w.s <= 0 || w.s >= w.track.length) {
      w.s = Math.max(0, Math.min(w.track.length, w.s))
      if (w.rest === 0) {
        w.dir = w.dir === 1 ? -1 : 1
        w.rest = 2.5
      }
    }
    const k = Math.min(w.track.x.length - 1, Math.floor(w.s / w.track.step))
    w.x = w.track.x[k]
    w.z = w.track.z[k]
    const want = w.track.heading[k] + (w.dir < 0 ? Math.PI : 0)
    const d = Math.atan2(Math.sin(want - w.heading), Math.cos(want - w.heading))
    w.heading += d * (1 - Math.exp(-4 * dt))
  }
}
