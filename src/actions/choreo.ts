// What her hands do in every action, step by step, as plain data (no three.js): reach for a thing, take it, use it, put it back.
// `p` runs from 0 to 1 over the action. The arms are solved from these points (armIk.ts), so a hand really ends up at the thing.
//
// Directions of a hand are in her own frame: +x her left, +y up, +z the way she faces. `f` is where the fingers point and
// `palm` where the palm looks; the thumb then points along f × palm for the right hand and palm × f for the left.
import { WARDROBE, type Spot } from '../home/homeLayout.ts'

export type V3 = readonly [number, number, number]
/** A place: in the world, in her own frame (from the floor between her feet), or measured from her mouth. */
export type Point = { w: V3 } | { l: V3 } | { m: V3 }
export type Track = ReadonlyArray<readonly [number, number]>

export interface HandKey {
  p: number
  /** Where the middle of the fist (or, with `tip`, the fingertips) goes; null = the arm hangs or rests as the pose says. */
  at: Point | null
  f?: V3
  palm?: V3
  /** 0 = open, 1 = a fist. */
  curl?: number
  tip?: boolean
}

export type PropId = 'toothbrush' | 'foam' | 'bread' | 'cup' | 'notebook' | 'bag' | 'coat' | 'mask' | 'pen' | 'page' | 'suds' | 'gloveL' | 'gloveR'
/** Where a thing is from `p` on: at its own place, in a hand, between both hands, at a point, or not to be seen. */
export interface PropKey {
  p: number
  where: 'rest' | 'R' | 'L' | 'both' | 'gone' | Point
}

export interface Script {
  /** 1 = seated. */
  sit?: Track
  /** 1 = on the bed with her legs stretched out, and 1 = lying on her back (0 = sitting up). */
  bed?: Track
  lie?: Track
  /** 1 = her eyes are shut. */
  shut?: Track
  /** 1 = her wide smile. */
  glad?: Track
  /** Where she is over time, when she moves during the action (x, z). */
  path?: readonly [Track, Track]
  /** Where she sits, when it is not the spot itself. */
  seat?: { x: number; z: number }
  lean?: Track
  /** Extra nod (+ = down) and turn (+ = to her left) of the head. */
  nod?: Track
  turn?: Track
  mouth?: Track
  R?: HandKey[]
  L?: HandKey[]
  /** Small quick movements on top (metres), from the progress and the clock. */
  shake?: (p: number, t: number) => { R?: V3; L?: V3 }
  props?: Partial<Record<PropId, PropKey[]>>
  /** The size of a thing over time (bread gets smaller with every bite). */
  size?: Partial<Record<PropId, Track>>
  /** Tap water runs while this is over a half. */
  water?: Track
  /** From here on what she puts on is worn. */
  wornAt?: number
}

export function sample(track: Track | undefined, p: number, fallback = 0): number {
  if (!track || track.length === 0) return fallback
  if (p <= track[0][0]) return track[0][1]
  for (let i = 1; i < track.length; i++) {
    if (p > track[i][0]) continue
    const [p0, a] = track[i - 1]
    const [p1, b] = track[i]
    const t = (p - p0) / Math.max(1e-6, p1 - p0)
    return a + (b - a) * t * t * (3 - 2 * t)
  }
  return track[track.length - 1][1]
}

// ---- where things are ------------------------------------------------------------------------------------

/** The bathroom basin: the cup with the toothbrush stands on its rim, on her right. */
export const TOOTHBRUSH: V3 = [6.63, 0.99, -7.5]
export const HOME_TAP: V3 = [6.76, 0.97, -7.7]
/** Her place at the dining table: the chair nearest the bathroom, her plate and her cup of tea. */
export const BREAKFAST = { seat: { x: 4.3, z: -7.72 }, plate: [4.3, 0.77, -8.16] as V3, bread: [4.35, 0.8, -8.12] as V3, cup: [4.49, 0.815, -8.11] as V3 }
/** The notebook and her bag at the end of the table. */
export const NOTEBOOK_AT: V3 = [3.06, 0.785, -8.27]
export const BAG_AT: V3 = [3.03, 0.83, -8.63]
/** Her lab coat on the wardrobe rail, and how far the sliding door goes. */
export const COAT_AT: V3 = [WARDROBE.x + 0.04, 1.62, WARDROBE.z + 0.02]
export const WARDROBE_DOOR = { x: WARDROBE.x, z: WARDROBE.z + 0.324, slide: -0.56 }
export const DOOR_KNOB: V3 = [2.885, 1.05, 0.02]
/** The clinic's counter (its floor is 45 cm up). */
const F = 0.45
export const CLINIC_TAP: V3 = [-185.8, F + 1.09, -480.86]
export const MASK_BOX: V3 = [-188.4, F + 0.97, -480.86]
export const GLOVE_BOX: V3 = [-190.8, F + 0.97, -480.86]

// ---- the scripts ------------------------------------------------------------------------------------------

const UP: V3 = [0, 1, 0]
const DOWN: V3 = [0, -1, 0]
const LEFT: V3 = [1, 0, 0]
const RIGHT: V3 = [-1, 0, 0]
const AHEAD: V3 = [0, 0, 1]

const w = (v: V3, dx = 0, dy = 0, dz = 0): Point => ({ w: [v[0] + dx, v[1] + dy, v[2] + dz] })
const l = (x: number, y: number, z: number): Point => ({ l: [x, y, z] })
const m = (x: number, y: number, z: number): Point => ({ m: [x, y, z] })

const brush: Script = {
  lean: [[0, 0], [0.1, 0.2], [0.18, 0.06], [0.68, 0.06], [0.76, 0.3], [0.9, 0.24], [1, 0]],
  nod: [[0, 0], [0.1, 0.3], [0.2, 0.08], [0.68, 0.08], [0.76, 0.4], [0.9, 0.3], [1, 0]],
  mouth: [[0.2, 0], [0.26, 0.45], [0.66, 0.45], [0.7, 0]],
  R: [
    { p: 0, at: null },
    { p: 0.1, at: w(TOOTHBRUSH), f: AHEAD, palm: LEFT, curl: 0.25 },
    { p: 0.14, at: w(TOOTHBRUSH), f: AHEAD, palm: LEFT, curl: 1 },
    { p: 0.25, at: m(-0.015, 0, 0.125), f: UP, palm: LEFT, curl: 1 },
    { p: 0.66, at: m(-0.015, 0, 0.125), f: UP, palm: LEFT, curl: 1 },
    { p: 0.75, at: w(HOME_TAP, -0.04, -0.02, 0.1), f: [0.2, 0, 1], palm: LEFT, curl: 1 },
    { p: 0.85, at: w(HOME_TAP, -0.04, -0.02, 0.1), f: [0.2, 0, 1], palm: LEFT, curl: 1 },
    { p: 0.92, at: w(TOOTHBRUSH), f: AHEAD, palm: LEFT, curl: 1 },
    { p: 0.95, at: w(TOOTHBRUSH), f: AHEAD, palm: LEFT, curl: 0.2 },
    { p: 1, at: null },
  ],
  shake: (p, t) => (p > 0.25 && p < 0.66 ? { R: [Math.sin(t * 26) * 0.011, Math.sin(t * 2.1) * 0.008, 0] } : p > 0.75 && p < 0.85 ? { R: [0, Math.sin(t * 20) * 0.01, 0] } : {}),
  props: {
    toothbrush: [{ p: 0, where: 'rest' }, { p: 0.13, where: 'R' }, { p: 0.94, where: 'rest' }],
    foam: [{ p: 0, where: 'gone' }, { p: 0.36, where: m(0, -0.004, 0.004) }, { p: 0.78, where: 'gone' }],
  },
  size: { foam: [[0.36, 0.2], [0.6, 1], [0.78, 1]] },
  water: [[0.69, 0], [0.71, 1], [0.86, 1], [0.88, 0]],
}

const mirror: Script = {
  lean: [[0, 0], [0.15, 0.1], [0.85, 0.1], [1, 0]],
  turn: [[0, 0], [0.42, 0], [0.55, 0.38], [0.68, 0.38], [0.8, -0.3], [0.9, -0.3], [1, 0]],
  R: [
    { p: 0, at: null },
    { p: 0.16, at: m(-0.062, 0.115, 0.0), f: [0.35, 0.94, 0], palm: [0.5, -0.2, -0.84], curl: 0.3, tip: true },
    { p: 0.34, at: m(-0.082, 0.03, -0.022), f: [0.1, 0.98, 0.1], palm: [0.8, 0, -0.6], curl: 0.4, tip: true },
    { p: 0.44, at: m(-0.06, -0.05, 0.0), f: [0.3, 0.9, 0.2], palm: [0.6, 0, -0.8], curl: 0.4, tip: true },
    { p: 0.56, at: null },
  ],
  L: [
    { p: 0, at: null },
    { p: 0.16, at: m(0.062, 0.115, 0.0), f: [-0.35, 0.94, 0], palm: [-0.5, -0.2, -0.84], curl: 0.3, tip: true },
    { p: 0.34, at: m(0.082, 0.03, -0.022), f: [-0.1, 0.98, 0.1], palm: [-0.8, 0, -0.6], curl: 0.4, tip: true },
    { p: 0.44, at: m(0.06, -0.05, 0.0), f: [-0.3, 0.9, 0.2], palm: [-0.6, 0, -0.8], curl: 0.4, tip: true },
    { p: 0.56, at: null },
  ],
}

const HOLD_L: V3 = [-0.55, -0.2, 0.8]
const HOLD_R: V3 = [0.55, -0.2, 0.8]
const dress: Script = {
  lean: [[0, 0], [0.24, 0], [0.32, 0.22], [0.42, 0.02], [0.55, -0.04], [0.68, 0.03], [1, 0]],
  nod: [[0, 0], [0.62, 0], [0.7, 0.35], [0.88, 0.35], [0.95, 0]],
  L: [
    { p: 0, at: null },
    { p: 0.09, at: { w: [WARDROBE.x - 0.21, 1.05, WARDROBE.z + 0.37] }, f: [0, 0.35, 0.94], palm: [-0.6, 0, 0.8], curl: 0.3 },
    { p: 0.18, at: { w: [WARDROBE.x - 0.40, 1.05, WARDROBE.z + 0.37] }, f: [0.2, 0.35, 0.92], palm: [-0.6, 0, 0.8], curl: 0.3 },
    { p: 0.3, at: { w: [WARDROBE.x - 0.08, 1.52, WARDROBE.z + 0.16] }, f: HOLD_L, palm: [-0.8, 0, -0.55], curl: 0.35 },
    { p: 0.35, at: { w: [WARDROBE.x - 0.08, 1.52, WARDROBE.z + 0.16] }, f: HOLD_L, palm: [-0.8, 0, -0.55], curl: 0.9 },
    { p: 0.44, at: l(0.17, 1.3, 0.38), f: [-0.3, 0.5, 0.8], palm: [-0.8, 0, -0.55], curl: 0.9 },
    { p: 0.53, at: l(0.3, 1.32, 0.1), f: [0.3, 0.9, 0], palm: [-0.7, 0, -0.7], curl: 0.9 },
    { p: 0.58, at: l(0.36, 1.0, -0.1), f: [0.3, -0.9, -0.2], palm: RIGHT, curl: 0.3 },
    { p: 0.65, at: l(0.3, 1.02, 0.34), f: [0, 0.1, 1], palm: RIGHT, curl: 0.2 },
    { p: 0.71, at: l(0.03, 1.17, 0.205), f: [-0.75, -0.3, 0.1], palm: [0, 0, -1], curl: 0.45, tip: true },
    { p: 0.87, at: l(0.03, 0.82, 0.235), f: [-0.7, -0.6, 0.1], palm: [0, 0, -1], curl: 0.45, tip: true },
    { p: 0.95, at: null },
  ],
  R: [
    { p: 0, at: null },
    { p: 0.18, at: null },
    { p: 0.3, at: { w: [WARDROBE.x + 0.16, 1.52, WARDROBE.z + 0.16] }, f: HOLD_R, palm: [0.8, 0, -0.55], curl: 0.35 },
    { p: 0.35, at: { w: [WARDROBE.x + 0.16, 1.52, WARDROBE.z + 0.16] }, f: HOLD_R, palm: [0.8, 0, -0.55], curl: 0.9 },
    { p: 0.44, at: l(-0.17, 1.3, 0.38), f: [0.3, 0.5, 0.8], palm: [0.8, 0, -0.55], curl: 0.9 },
    { p: 0.53, at: l(-0.3, 1.32, 0.1), f: [-0.3, 0.9, 0], palm: [0.7, 0, -0.7], curl: 0.9 },
    { p: 0.58, at: l(-0.36, 1.0, -0.1), f: [-0.3, -0.9, -0.2], palm: LEFT, curl: 0.3 },
    { p: 0.65, at: l(-0.3, 1.02, 0.34), f: [0, 0.1, 1], palm: LEFT, curl: 0.2 },
    { p: 0.71, at: l(-0.03, 1.17, 0.205), f: [0.75, -0.3, 0.1], palm: [0, 0, -1], curl: 0.45, tip: true },
    { p: 0.87, at: l(-0.03, 0.82, 0.235), f: [0.7, -0.6, 0.1], palm: [0, 0, -1], curl: 0.45, tip: true },
    { p: 0.95, at: null },
  ],
  shake: (p, t) => (p > 0.71 && p < 0.87 ? { R: [Math.sin(t * 9) * 0.008, 0, 0], L: [-Math.sin(t * 9) * 0.008, 0, 0] } : {}),
  props: { coat: [{ p: 0, where: 'rest' }, { p: 0.35, where: 'both' }, { p: 0.48, where: l(0, 1.3, -0.14) }, { p: 0.55, where: 'gone' }] },
  wornAt: 0.55,
}
/** How far the wardrobe's sliding door is open, 0..1, over the dressing. */
export const WARDROBE_OPEN: Track = [[0.09, 0], [0.24, 1], [0.88, 1], [1, 0]]

/** Taking a bite: from the plate to the mouth and down again to chew. */
const bite = (reach: number, mouth: number, down: number): HandKey[] => [
  { p: reach, at: w(BREAKFAST.bread, 0, 0.02, 0), f: [0.1, -0.75, 0.65], palm: [0.25, -0.6, -0.7], curl: 0.5, tip: true },
  { p: mouth, at: m(-0.004, -0.004, 0.03), f: [0.45, 0.6, -0.55], palm: [0.55, 0.1, -0.8], curl: 0.55, tip: true },
  { p: mouth + 0.02, at: m(-0.004, -0.004, 0.03), f: [0.45, 0.6, -0.55], palm: [0.55, 0.1, -0.8], curl: 0.55, tip: true },
  { p: down, at: { w: [BREAKFAST.bread[0] + 0.01, 0.92, -8.0] }, f: [0.4, 0.2, 0.9], palm: [0.7, -0.2, -0.6], curl: 0.55, tip: true },
]
const CUP_HOLD = { f: [0.8, 0, 0.6] as V3, palm: [0.6, 0, -0.8] as V3 }
const eat: Script = {
  sit: [[0, 0], [0.09, 1], [0.92, 1], [1, 0]],
  seat: BREAKFAST.seat,
  lean: [[0, 0], [0.12, 0.26], [0.22, 0.1], [0.6, 0.1], [0.67, 0.24], [0.74, 0.08], [0.82, 0.05], [0.88, 0.24], [0.92, 0.1], [1, 0]],
  nod: [[0, 0], [0.12, 0.25], [0.22, 0.06], [0.68, 0.06], [0.75, -0.12], [0.83, -0.16], [0.88, 0.1], [1, 0]],
  // opens for a bite, then chews
  mouth: [[0.19, 0], [0.215, 0.8], [0.235, 0.05], [0.26, 0.3], [0.28, 0.05], [0.3, 0.3], [0.32, 0], [0.355, 0], [0.375, 0.8], [0.395, 0.05], [0.42, 0.3], [0.44, 0.05], [0.46, 0.3], [0.48, 0], [0.51, 0], [0.53, 0.8], [0.55, 0.05], [0.57, 0.3], [0.59, 0.05], [0.61, 0.3], [0.63, 0], [0.73, 0], [0.75, 0.3], [0.83, 0.3], [0.85, 0]],
  R: [
    { p: 0.07, at: null },
    ...bite(0.13, 0.215, 0.28),
    { p: 0.32, at: { w: [BREAKFAST.bread[0] + 0.01, 0.92, -8.0] }, f: [0.4, 0.2, 0.9], palm: [0.7, -0.2, -0.6], curl: 0.55, tip: true },
    ...bite(0.13, 0.375, 0.44).slice(1),
    ...bite(0.13, 0.53, 0.6).slice(1, 3),
    { p: 0.66, at: w(BREAKFAST.cup, 0.02, 0, 0), ...CUP_HOLD, curl: 0.25 },
    { p: 0.68, at: w(BREAKFAST.cup), ...CUP_HOLD, curl: 0.75 },
    { p: 0.75, at: m(-0.01, -0.035, 0.066), f: [0.9, 0.1, 0.2], palm: [0.2, 0, -1], curl: 0.75 },
    { p: 0.82, at: m(-0.01, -0.012, 0.064), f: [0.95, 0.1, 0.1], palm: [0.1, -0.62, -0.78], curl: 0.75 },
    { p: 0.88, at: w(BREAKFAST.cup), ...CUP_HOLD, curl: 0.75 },
    { p: 0.9, at: w(BREAKFAST.cup, 0.02, 0, 0), ...CUP_HOLD, curl: 0.2 },
    { p: 0.95, at: null },
  ],
  L: [
    { p: 0.07, at: null },
    { p: 0.14, at: { w: [4.12, 0.8, -8.03] }, f: [-0.45, -0.1, 0.9], palm: DOWN, curl: 0.25 },
    { p: 0.9, at: { w: [4.12, 0.8, -8.03] }, f: [-0.45, -0.1, 0.9], palm: DOWN, curl: 0.25 },
    { p: 0.95, at: null },
  ],
  props: {
    bread: [{ p: 0, where: 'rest' }, { p: 0.14, where: 'R' }, { p: 0.54, where: 'gone' }],
    cup: [{ p: 0, where: 'rest' }, { p: 0.68, where: 'R' }, { p: 0.885, where: 'rest' }],
  },
  size: { bread: [[0.22, 1], [0.226, 0.72], [0.38, 0.72], [0.386, 0.44], [0.54, 0.44]] },
}

const pack: Script = {
  lean: [[0, 0], [0.12, 0.2], [0.3, 0.1], [0.42, 0.14], [0.56, 0.2], [0.7, 0.02], [1, 0]],
  nod: [[0, 0], [0.12, 0.3], [0.6, 0.3], [0.75, 0.15], [0.9, 0.25], [1, 0]],
  R: [
    { p: 0, at: null },
    { p: 0.12, at: w(NOTEBOOK_AT, -0.07, 0.015, 0), f: [0.1, -0.35, 0.94], palm: [0, -0.94, -0.35], curl: 0.2, tip: true },
    { p: 0.16, at: w(NOTEBOOK_AT, -0.07, 0.015, 0), f: [0.1, -0.35, 0.94], palm: [0, -0.94, -0.35], curl: 0.4, tip: true },
    { p: 0.3, at: w(BAG_AT, 0, 0.27, 0.0), f: [0.1, -0.98, 0.15], palm: LEFT, curl: 0.4, tip: true },
    { p: 0.42, at: w(BAG_AT, 0, 0.13, 0.0), f: [0.1, -0.98, 0.15], palm: LEFT, curl: 0.4, tip: true },
    { p: 0.46, at: w(BAG_AT, 0, 0.17, 0.02), f: [0.1, -0.98, 0.15], palm: LEFT, curl: 0.1, tip: true },
    { p: 0.55, at: w(BAG_AT, -0.02, 0.06, 0.06), f: [0.3, -0.5, 0.8], palm: LEFT, curl: 0.5 },
    { p: 0.68, at: l(-0.17, 1.0, 0.3), f: [0.3, -0.4, 0.86], palm: LEFT, curl: 0.5 },
    { p: 0.78, at: l(-0.21, 0.93, 0.27), f: [0.2, -0.7, 0.6], palm: LEFT, curl: 0.4 },
    { p: 0.9, at: l(-0.2, 0.9, 0.28), f: [0.2, -0.7, 0.6], palm: [0.6, -0.4, -0.6], curl: 0.15 },
    { p: 1, at: null },
  ],
  L: [
    { p: 0, at: null },
    { p: 0.2, at: w(BAG_AT, -0.02, 0.05, -0.07), f: [-0.3, -0.4, 0.86], palm: RIGHT, curl: 0.3 },
    { p: 0.55, at: w(BAG_AT, -0.02, 0.05, -0.07), f: [-0.3, -0.4, 0.86], palm: RIGHT, curl: 0.5 },
    { p: 0.68, at: l(-0.02, 1.0, 0.3), f: [-0.3, -0.4, 0.86], palm: RIGHT, curl: 0.5 },
    // the strap goes over her left shoulder
    { p: 0.78, at: l(0.1, 1.34, 0.12), f: [0, 0.5, -0.86], palm: [-0.2, -0.8, -0.5], curl: 0.6 },
    { p: 0.86, at: l(0.1, 1.34, 0.12), f: [0, 0.5, -0.86], palm: [-0.2, -0.8, -0.5], curl: 0.6 },
    { p: 1, at: null },
  ],
  props: {
    notebook: [{ p: 0, where: 'rest' }, { p: 0.15, where: 'R' }, { p: 0.44, where: 'gone' }],
    bag: [{ p: 0, where: 'rest' }, { p: 0.55, where: 'both' }, { p: 0.76, where: 'gone' }],
  },
  wornAt: 0.75,
}

const door: Script = {
  lean: [[0, 0], [0.4, 0.1], [1, 0.05]],
  L: [
    { p: 0, at: null },
    { p: 0.45, at: w(DOOR_KNOB, 0, 0, -0.07), f: [0, 0.1, 1], palm: [-0.5, -0.86, 0], curl: 0.35 },
    { p: 0.65, at: w(DOOR_KNOB, 0, 0, -0.07), f: [0, 0.1, 1], palm: [-0.5, -0.86, 0], curl: 0.8 },
    { p: 1, at: w(DOOR_KNOB, 0, -0.01, -0.05), f: [0, 0.1, 1], palm: [-0.9, -0.4, 0], curl: 0.8 },
  ],
}

const HANDS_L = { f: [-0.25, -0.35, 0.9] as V3, palm: [-0.9, -0.3, 0] as V3 }
const HANDS_R = { f: [0.25, -0.35, 0.9] as V3, palm: [0.9, -0.3, 0] as V3 }
const wash: Script = {
  lean: [[0, 0], [0.14, 0.24], [0.86, 0.24], [1, 0]],
  nod: [[0, 0], [0.14, 0.35], [0.86, 0.35], [1, 0]],
  R: [
    { p: 0, at: null },
    { p: 0.14, at: w(CLINIC_TAP, -0.034, -0.1, -0.02), ...HANDS_R, curl: 0.15 },
    { p: 0.88, at: w(CLINIC_TAP, -0.034, -0.1, -0.02), ...HANDS_R, curl: 0.15 },
    { p: 0.94, at: l(-0.12, 1.08, 0.34), f: [0.2, 0.7, 0.6], palm: LEFT, curl: 0.1 },
    { p: 1, at: null },
  ],
  L: [
    { p: 0, at: null },
    { p: 0.14, at: w(CLINIC_TAP, 0.034, -0.1, -0.02), ...HANDS_L, curl: 0.15 },
    { p: 0.88, at: w(CLINIC_TAP, 0.034, -0.1, -0.02), ...HANDS_L, curl: 0.15 },
    { p: 0.94, at: l(0.12, 1.08, 0.34), f: [-0.2, 0.7, 0.6], palm: RIGHT, curl: 0.1 },
    { p: 1, at: null },
  ],
  shake: (p, t) => {
    if (p < 0.2 || p > 0.86) return {}
    const a = t * 9
    return { R: [0, Math.sin(a) * 0.012, Math.cos(a) * 0.03], L: [0, -Math.sin(a) * 0.012, -Math.cos(a) * 0.03] }
  },
  props: { suds: [{ p: 0, where: 'gone' }, { p: 0.3, where: 'both' }, { p: 0.74, where: 'gone' }] },
  size: { suds: [[0.3, 0.2], [0.5, 1], [0.66, 1], [0.74, 0.1]] },
  water: [[0.1, 0], [0.12, 1], [0.3, 1], [0.32, 0], [0.62, 0], [0.64, 1], [0.88, 1], [0.9, 0]],
}

const mask: Script = {
  lean: [[0, 0], [0.14, 0.2], [0.3, 0.02], [1, 0]],
  nod: [[0, 0], [0.14, 0.25], [0.32, 0.05], [1, 0]],
  R: [
    { p: 0, at: null },
    { p: 0.14, at: w(MASK_BOX, 0, 0.06, -0.01), f: [0.1, -0.7, 0.7], palm: [0.2, -0.7, -0.7], curl: 0.2, tip: true },
    { p: 0.19, at: w(MASK_BOX, 0, 0.06, -0.01), f: [0.1, -0.7, 0.7], palm: [0.2, -0.7, -0.7], curl: 0.55, tip: true },
    { p: 0.34, at: l(-0.085, 1.2, 0.3), f: [0.2, 0.75, 0.6], palm: [0.9, 0, -0.4], curl: 0.5, tip: true },
    { p: 0.5, at: m(-0.075, 0.0, 0.0), f: [0.2, 0.95, -0.1], palm: [0.85, 0, -0.5], curl: 0.5, tip: true },
    { p: 0.64, at: m(-0.088, 0.055, -0.075), f: [0.1, 0.9, -0.4], palm: [0.95, 0, -0.2], curl: 0.5, tip: true },
    { p: 0.76, at: m(-0.02, 0.042, 0.03), f: [0.4, 0.9, -0.1], palm: [0.4, 0, -0.9], curl: 0.4, tip: true },
    { p: 0.86, at: m(-0.03, 0.036, 0.022), f: [0.4, 0.9, -0.1], palm: [0.4, 0, -0.9], curl: 0.4, tip: true },
    { p: 1, at: null },
  ],
  L: [
    { p: 0.16, at: null },
    { p: 0.34, at: l(0.085, 1.2, 0.3), f: [-0.2, 0.75, 0.6], palm: [-0.9, 0, -0.4], curl: 0.5, tip: true },
    { p: 0.5, at: m(0.075, 0.0, 0.0), f: [-0.2, 0.95, -0.1], palm: [-0.85, 0, -0.5], curl: 0.5, tip: true },
    { p: 0.64, at: m(0.088, 0.055, -0.075), f: [-0.1, 0.9, -0.4], palm: [-0.95, 0, -0.2], curl: 0.5, tip: true },
    { p: 0.78, at: null },
  ],
  props: { mask: [{ p: 0, where: 'gone' }, { p: 0.18, where: 'R' }, { p: 0.33, where: 'both' }, { p: 0.5, where: 'gone' }] },
  wornAt: 0.5,
}

const gloves: Script = {
  lean: [[0, 0], [0.12, 0.2], [0.24, 0.05], [1, 0]],
  nod: [[0, 0], [0.12, 0.3], [0.9, 0.3], [1, 0]],
  R: [
    { p: 0, at: null },
    { p: 0.11, at: w(GLOVE_BOX, 0, 0.06, -0.01), f: [0.1, -0.7, 0.7], palm: [0.2, -0.7, -0.7], curl: 0.2, tip: true },
    { p: 0.15, at: w(GLOVE_BOX, 0, 0.06, -0.01), f: [0.1, -0.7, 0.7], palm: [0.2, -0.7, -0.7], curl: 0.6, tip: true },
    // pulls the first glove up over the left hand
    { p: 0.3, at: l(0.0, 1.16, 0.38), f: [0.8, -0.3, 0.3], palm: [0, -0.5, -0.85], curl: 0.5, tip: true },
    { p: 0.46, at: l(0.075, 1.0, 0.31), f: [0.8, -0.3, 0.3], palm: [0, -0.5, -0.85], curl: 0.5, tip: true },
    // then holds still for the second
    { p: 0.6, at: l(-0.09, 1.05, 0.36), f: [0.15, 0.85, 0.45], palm: [0.6, 0.2, -0.75], curl: 0.02 },
    { p: 0.84, at: l(-0.09, 1.05, 0.36), f: [0.15, 0.85, 0.45], palm: [0.6, 0.2, -0.75], curl: 0.02 },
    { p: 0.9, at: l(-0.09, 1.05, 0.36), f: [0.15, 0.85, 0.45], palm: [0.6, 0.2, -0.75], curl: 0.8 },
    { p: 1, at: null },
  ],
  L: [
    { p: 0.12, at: null },
    { p: 0.28, at: l(0.09, 1.05, 0.36), f: [-0.15, 0.85, 0.45], palm: [-0.6, 0.2, -0.75], curl: 0.02 },
    { p: 0.5, at: l(0.09, 1.05, 0.36), f: [-0.15, 0.85, 0.45], palm: [-0.6, 0.2, -0.75], curl: 0.02 },
    { p: 0.62, at: l(0.0, 1.16, 0.38), f: [-0.8, -0.3, 0.3], palm: [0, -0.5, -0.85], curl: 0.5, tip: true },
    { p: 0.8, at: l(-0.075, 1.0, 0.31), f: [-0.8, -0.3, 0.3], palm: [0, -0.5, -0.85], curl: 0.5, tip: true },
    { p: 0.9, at: l(0.09, 1.05, 0.36), f: [-0.15, 0.85, 0.45], palm: [-0.6, 0.2, -0.75], curl: 0.8 },
    { p: 1, at: null },
  ],
  props: { gloveR: [{ p: 0, where: 'gone' }, { p: 0.15, where: 'R' }, { p: 0.38, where: 'gone' }], gloveL: [{ p: 0, where: 'gone' }, { p: 0.56, where: 'L' }, { p: 0.72, where: 'gone' }] },
}
/** When each glove is on. */
export const GLOVE_ON = { L: 0.38, R: 0.72 }

/** Sitting through a lecture or a clinic session: she takes notes, line after line, and looks up now and then. */
function notes(y: number, z: number, lean: number): Script {
  return {
    sit: [[0, 1], [1, 1]],
    lean: [[0, lean], [1, lean]],
    nod: [[0, 0.3], [0.2, 0.3], [0.24, -0.05], [0.33, -0.05], [0.37, 0.3], [0.6, 0.3], [0.64, -0.05], [0.74, -0.05], [0.78, 0.3], [1, 0.3]],
    R: [
      { p: 0, at: l(-0.05, y + 0.035, z), f: [0.35, -0.55, 0.75], palm: [0.55, -0.75, -0.35], curl: 0.62, tip: true },
      { p: 1, at: l(-0.05, y + 0.035, z), f: [0.35, -0.55, 0.75], palm: [0.55, -0.75, -0.35], curl: 0.62, tip: true },
    ],
    L: [
      { p: 0, at: l(0.13, y + 0.025, z - 0.01), f: [-0.5, -0.1, 0.86], palm: DOWN, curl: 0.15 },
      { p: 1, at: l(0.13, y + 0.025, z - 0.01), f: [-0.5, -0.1, 0.86], palm: DOWN, curl: 0.15 },
    ],
    shake: (p, t) => {
      // left to right across the page with small letters, then back to the next line
      const up = (p > 0.22 && p < 0.35) || (p > 0.62 && p < 0.76)
      const line = (t * 0.42) % 1
      return { R: up ? [0, 0.012, 0] : [0.055 - line * 0.11, Math.sin(t * 19) * 0.003, Math.sin(t * 23) * 0.005 - (Math.floor(t * 0.42) % 5) * 0.014] }
    },
    props: { pen: [{ p: 0, where: 'R' }], page: [{ p: 0, where: l(0, y, z) }] },
  }
}

/** Sitting down somewhere and getting up again, with the hands in the lap or busy with something. */
const RAMP: Track = [[0, 0], [0.14, 1], [0.9, 1], [1, 0]]
const lap = (x: number, z: number, turn?: Track): Script => ({
  sit: RAMP,
  seat: { x, z },
  turn,
  R: [{ p: 0.1, at: null }, { p: 0.2, at: l(-0.1, 0.62, 0.3), f: [0.35, -0.2, 0.9], palm: DOWN, curl: 0.2 }, { p: 0.86, at: l(-0.1, 0.62, 0.3), f: [0.35, -0.2, 0.9], palm: DOWN, curl: 0.2 }, { p: 0.94, at: null }],
  L: [{ p: 0.1, at: null }, { p: 0.2, at: l(0.1, 0.62, 0.3), f: [-0.35, -0.2, 0.9], palm: DOWN, curl: 0.2 }, { p: 0.86, at: l(0.1, 0.62, 0.3), f: [-0.35, -0.2, 0.9], palm: DOWN, curl: 0.2 }, { p: 0.94, at: null }],
})
/** Her notebook at the dining table, in the evening. */
const study: Script = (() => {
  const n = notes(0.775, 0.42, 0.14)
  const between = (keys: HandKey[] | undefined): HandKey[] => [{ p: 0.1, at: null }, { ...(keys as HandKey[])[0], p: 0.2 }, { ...(keys as HandKey[])[0], p: 0.88 }, { p: 0.94, at: null }]
  return {
    ...n, sit: RAMP, seat: { x: 3.1, z: -7.72 }, R: between(n.R), L: between(n.L),
    shake: (p, t) => (p > 0.2 && p < 0.88 && n.shake ? n.shake(p, t) : {}),
    props: { pen: [{ p: 0, where: 'gone' }, { p: 0.16, where: 'R' }, { p: 0.9, where: 'gone' }], page: [{ p: 0, where: 'gone' }, { p: 0.14, where: l(0, 0.775, 0.42) }, { p: 0.91, where: 'gone' }] },
  }
})()

/** Waking up: asleep on her back, eyes open, she sits up, stretches, moves to the foot of the bed and stands. */
const PILLOW = { x: 5.86, z: -4.68 }
const wake: Script = {
  bed: [[0, 1], [0.7, 1], [0.8, 0]],
  lie: [[0, 1], [0.34, 1], [0.48, 0]],
  sit: [[0, 0], [0.7, 0], [0.8, 1], [0.87, 1], [0.96, 0]],
  shut: [[0, 1], [0.24, 1], [0.27, 0.2], [0.29, 0.9], [0.32, 0], [0.52, 0], [0.56, 1], [0.61, 1], [0.65, 0]],
  mouth: [[0.52, 0], [0.56, 0.9], [0.6, 0.9], [0.64, 0]],
  path: [[[0, PILLOW.x], [0.7, PILLOW.x], [0.81, 5.2], [0.87, 5.2], [0.96, 4.62]], [[0, PILLOW.z], [0.7, PILLOW.z], [0.96, -4.62]]],
  lean: [[0.34, 0], [0.42, 0.25], [0.5, 0.02], [0.56, -0.1], [0.64, 0.05], [0.7, 0.2], [0.8, 0.05], [0.86, 0.05], [0.9, 0.3], [0.97, 0]],
  nod: [[0, 0.12], [0.34, 0.12], [0.44, 0.1], [0.54, -0.2], [0.62, -0.2], [0.68, 0.05], [1, 0]],
  turn: [[0, 0.18], [0.3, 0.18], [0.36, 0], [0.84, 0], [0.94, 0.06], [1, 0.06]],
  glad: [[0.32, 0], [0.42, 0.35], [0.52, 0.2], [0.64, 0.4], [0.88, 0.3], [0.96, 0.9]],
  R: [
    { p: 0, at: l(-0.1, 0.87, -0.2), f: [0.8, 0, 0.6], palm: DOWN, curl: 0.2 },
    { p: 0.34, at: l(-0.1, 0.87, -0.2), f: [0.8, 0, 0.6], palm: DOWN, curl: 0.2 },
    { p: 0.41, at: l(-0.3, 0.62, -0.16), f: [-0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 },
    { p: 0.47, at: l(-0.3, 0.62, -0.1), f: [-0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 },
    { p: 0.55, at: l(-0.26, 1.62, 0.02), f: [0.1, 1, 0], palm: AHEAD, curl: 0.7 },
    { p: 0.62, at: l(-0.3, 1.6, -0.02), f: [0.1, 1, 0], palm: AHEAD, curl: 0.7 },
    { p: 0.7, at: l(-0.3, 0.62, 0.1), f: [-0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 },
    { p: 0.86, at: l(-0.27, 0.6, 0.06), f: [-0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 },
    { p: 0.95, at: null },
  ],
  L: [
    { p: 0, at: l(0.14, 0.87, -0.12), f: [-0.8, 0, 0.6], palm: DOWN, curl: 0.2 },
    { p: 0.34, at: l(0.14, 0.87, -0.12), f: [-0.8, 0, 0.6], palm: DOWN, curl: 0.2 },
    { p: 0.41, at: l(0.3, 0.62, -0.16), f: [0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 },
    { p: 0.47, at: l(0.3, 0.62, -0.1), f: [0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 },
    { p: 0.55, at: l(0.26, 1.62, 0.02), f: [-0.1, 1, 0], palm: AHEAD, curl: 0.7 },
    { p: 0.62, at: l(0.3, 1.6, -0.02), f: [-0.1, 1, 0], palm: AHEAD, curl: 0.7 },
    { p: 0.7, at: l(0.3, 0.62, 0.1), f: [0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 },
    { p: 0.86, at: l(0.27, 0.6, 0.06), f: [0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 },
    { p: 0.95, at: null },
  ],
}
/** Going to bed: she sits down on the foot of it, moves up, lies back and shuts her eyes. */
const toBed: Script = {
  sit: [[0, 0], [0.16, 1], [0.3, 1], [0.44, 0]],
  bed: [[0.3, 0], [0.44, 1]],
  lie: [[0.48, 0], [0.7, 1]],
  shut: [[0.74, 0], [0.86, 1]],
  path: [[[0, 4.72], [0.16, 5.2], [0.3, 5.2], [0.46, PILLOW.x]], [[0, -4.45], [0.3, -4.45], [0.46, PILLOW.z]]],
  nod: [[0.6, 0], [0.75, 0.12]],
  R: [{ p: 0.16, at: null }, { p: 0.24, at: l(-0.27, 0.6, 0.06), f: [-0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 }, { p: 0.5, at: l(-0.3, 0.62, -0.12), f: [-0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 }, { p: 0.72, at: l(-0.1, 0.87, -0.2), f: [0.8, 0, 0.6], palm: DOWN, curl: 0.2 }],
  L: [{ p: 0.16, at: null }, { p: 0.24, at: l(0.27, 0.6, 0.06), f: [0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 }, { p: 0.5, at: l(0.3, 0.62, -0.12), f: [0.2, -0.2, 0.9], palm: DOWN, curl: 0.05 }, { p: 0.72, at: l(0.14, 0.87, -0.12), f: [-0.8, 0, 0.6], palm: DOWN, curl: 0.2 }],
}

const SCRIPTS: Partial<Record<Spot['id'], Script>> = {
  study,
  dinner: eat,
  sofa: lap(0.72, -2.4, [[0.2, 0], [0.4, -0.12], [0.7, 0.05], [0.9, 0]]),
  bed: toBed,
  wake,
  brush, mirror, dress, eat, pack, door, wash, mask, gloves,
  'seat-hall1': notes(0.785, 0.42, 0.12),
  'seat-hall2': notes(0.785, 0.42, 0.12),
  'seat-clinic': notes(0.66, 0.3, 0.1),
}

export const scriptOf = (id: Spot['id'] | null): Script | undefined => (id ? SCRIPTS[id] : undefined)

/** Seats her chair pulls her onto during the action, and how far she is onto it. */
export function anchorAt(spot: Spot, p: number): { x: number; z: number } {
  const s = scriptOf(spot.id)
  if (s?.path) return { x: sample(s.path[0], p), z: sample(s.path[1], p) }
  if (!s?.seat) return spot
  const k = sample(s.sit, p)
  return { x: spot.x + (s.seat.x - spot.x) * k, z: spot.z + (s.seat.z - spot.z) * k }
}
