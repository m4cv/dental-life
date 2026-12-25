// The route from the home to the university (Stage 7), as plain data and pure functions: no
// three.js, no React, so scripts/test-route.mjs can check it on plain Node. The scene draws it and the
// physics collides with it from the same numbers, so the two can never drift apart.
//
// Ground plane (x, z) in metres like the rest of the game: +x is east, -z is north.
//
// WHAT IS REAL AND WHAT IS ESTIMATED. Real: the university stands on Al-Shaab Street (شارع الشعب), east
// of Inma City in Aden, and its front is a cream stone building of four floors with arched windows and a
// projecting entrance (the user's photographs). Estimated, until the user sends the home's location and
// street-level photographs: where the home is relative to the university, so the whole drive is a
// stylised, COMPRESSED version (about 800 m instead of several kilometres); the roundabout, the side
// streets, the shops on Ninety Street and the lots along Al-Shaab Street follow the character of the
// satellite screenshots, not any real building. Moving something later is a data edit.
//
// The picture, from the home: the lane in front of the gate runs east to Ninety Street; Ninety Street
// (which used to stop at a barrier) goes on north for 330 m between rows of shops, with a few side
// streets; it ends at a roundabout; the third exit, to the west, is Al-Shaab Street, a 16 m street that
// runs west for 290 m with the university's walled compound on its north side.
import type { Bounds, Collider } from '../controls/movement.ts'
import {
  BOULEVARD, LAMP_R, PALM_R, PARAPET_H, STREET_COLLIDERS, mulberry32, splitRow, zoneAt,
  FLOOR_H, FRONT_E, SHOP_H, type Front, type LandmarkKind, type Lot, type Rect, type Row, type ZoneId,
} from '../street/streetLayout.ts'
import { HOME_COLLIDERS } from '../home/homeLayout.ts'
import { UNI, UNI_CAMERA_COLLIDERS, UNI_CAR_COLLIDERS, UNI_COLLIDERS, campusZoneAt } from '../university/uniLayout.ts'

const R = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0, x1, z0, z1 })

// ---------------------------------------------------------------------------------------------
// Ninety Street, north of where Stage 5 stopped, and its side streets.
// ---------------------------------------------------------------------------------------------

/** Ninety Street goes on from the old end (z -70) to the roundabout (z -405). */
export const NORTH = { z0: -405, z1: -70 }

/** The roundabout: a paved square the width of Ninety Street with a round island in the middle. */
export const PLAZA = R(BOULEVARD.x0, BOULEVARD.x1, -435, -405)
export const ISLAND = { x: 79, z: -420, r: 7.5, h: 0.45 }
/** The ring road around the island: the lanes in the middle of it. */
export const RING_R = 11.25

/** The open strips between the road and the buildings: 16 m on the west side, 12 m on the east side. */
export const FRONT_W = 16
/** Depth of the building rows along Ninety Street. */
const WEST_ROW: [number, number] = [28, BOULEVARD.x0 - FRONT_W]
const EAST_ROW: [number, number] = [BOULEVARD.x1 + FRONT_E, 124]

/** Side streets: 7 m wide, across the open strip and in between the buildings, each ending in a blind wall. */
export const SIDE_W = 7
const SIDE_LW = BOULEVARD.x0 - WEST_ROW[0]
const SIDE_LE = 20
export interface SideStreet {
  id: string
  side: 'W' | 'E'
  z: number
  rect: Rect
}
const side = (id: string, s: 'W' | 'E', z: number): SideStreet => ({
  id,
  side: s,
  z,
  rect: s === 'W' ? R(BOULEVARD.x0 - SIDE_LW, BOULEVARD.x0, z - SIDE_W / 2, z + SIDE_W / 2) : R(BOULEVARD.x1, BOULEVARD.x1 + SIDE_LE, z - SIDE_W / 2, z + SIDE_W / 2),
})
export const SIDE_STREETS: SideStreet[] = [side('w1', 'W', -140), side('w2', 'W', -245), side('w3', 'W', -330), side('e1', 'E', -185), side('e2', 'E', -290), side('e3', 'E', -365)]

/** The public garden on the west side: a fence, lawns in a pattern, a fountain in the middle (drawn after 791202.jpg). */
export const GARDEN = {
  rect: R(37, 61, -132, -75),
  fenceH: 1.15,
  /** The gate in the fence toward the street. */
  gate: [-106, -101] as [number, number],
  fountain: { x: 49, z: -103.5, r: 2.6 },
}

// ---------------------------------------------------------------------------------------------
// Al-Shaab Street: west from the roundabout, 16 m of asphalt, 3 m pavements, rows of buildings.
// ---------------------------------------------------------------------------------------------

export const SHAAB = {
  x0: -230,
  x1: BOULEVARD.x0,
  z0: -428,
  z1: -412,
  pavN: [-431, -428] as [number, number],
  pavS: [-412, -409] as [number, number],
  /** Middle of the westbound lane (the north half), in right-hand traffic. */
  laneZ: -424,
}

// ---------------------------------------------------------------------------------------------
// The university's compound, on the north side of Al-Shaab Street: its data lives in university/uniLayout.ts
// (Stage 8 made the ground floor of the main building and the courtyard behind it walkable).
// ---------------------------------------------------------------------------------------------

export {
  UNI, UNI_BLOCKS, UNI_BOOTH, UNI_BOOTH_H, UNI_CANOPY, UNI_CANOPY_POLES, UNI_FLOOR, UNI_LAMPS, UNI_PALMS, UNI_PILLARS, UNI_SIGN, UNI_STEPS, UNI_WALLS,
} from '../university/uniLayout.ts'

// ---------------------------------------------------------------------------------------------
// Roads
// ---------------------------------------------------------------------------------------------

const cw = BOULEVARD.carriageW
const ce = BOULEVARD.carriageE

/** Asphalt of the route (pieces that do not overlap, so nothing flickers where roads meet). */
export const ROUTE_ASPHALT: Rect[] = [
  R(cw[0], cw[1], NORTH.z0, NORTH.z1),
  R(ce[0], ce[1], NORTH.z0, NORTH.z1),
  PLAZA,
  R(SHAAB.x0, SHAAB.x1, SHAAB.z0, SHAAB.z1),
  ...SIDE_STREETS.map((s) => s.rect),
]

/** Paved pieces: the pavements and the median of Ninety Street, and the pavements of Al-Shaab Street. */
export const ROUTE_PAVING: Rect[] = [
  R(BOULEVARD.pavementW[0], BOULEVARD.pavementW[1], NORTH.z0, NORTH.z1),
  R(BOULEVARD.median[0], BOULEVARD.median[1], NORTH.z0, NORTH.z1),
  R(BOULEVARD.pavementE[0], BOULEVARD.pavementE[1], NORTH.z0, NORTH.z1),
  R(SHAAB.x0, SHAAB.x1, SHAAB.pavN[0], SHAAB.pavN[1]),
  R(SHAAB.x0, SHAAB.x1, SHAAB.pavS[0], SHAAB.pavS[1]),
]

/** How far the blocks of Inma stand back from the pavements of Al-Shaab Street. */
export const VERGE = 6

// ---------------------------------------------------------------------------------------------
// Buildings: rows of lots, split with a fixed seed so the route is always the same.
// ---------------------------------------------------------------------------------------------

/** The segments of [z0, z1] left between the side streets of one side (north to south). */
function segments(sideId: 'W' | 'E', z0: number, z1: number): [number, number][] {
  const cuts = SIDE_STREETS.filter((s) => s.side === sideId).map((s) => [s.z - SIDE_W / 2, s.z + SIDE_W / 2] as [number, number]).sort((a, b) => a[0] - b[0])
  const out: [number, number][] = []
  let cursor = z0
  for (const [a, b] of cuts) {
    out.push([cursor, a])
    cursor = b
  }
  out.push([cursor, z1])
  return out
}

/** The blocks of Ninety Street from north to south: named ones after the satellite pictures, and ordinary shops with flats ('shops'). */
type Block = { w: number; kind?: LandmarkKind; name?: string; floors?: number }
const EAST_BLOCKS: Block[][] = [
  [{ w: 19, kind: 'library', name: 'المكتبة العالمية', floors: 5 }, { w: 17.5 }],
  [{ w: 42, kind: 'hospital', name: 'مستشفى الريادة الدولي', floors: 7 }, { w: 26, kind: 'college', name: 'جامعة الريادة', floors: 5 }],
  [{ w: 36, kind: 'curved', name: 'عدن سنتر', floors: 6 }, { w: 40 }, { w: 22, kind: 'hotel', name: 'فندق طيبة', floors: 7 }],
  [{ w: 48 }, { w: 34, kind: 'hall', name: 'السعيد للسيراميك', floors: 2 }, { w: 9.5 }, { w: 20, kind: 'hotel', name: 'فندق اليمامة', floors: 7 }],
]
const WEST_BLOCKS: Block[][] = [
  [{ w: 27.5 }, { w: 48, kind: 'mall', name: 'ناينتي مول', floors: 3 }],
  [{ w: 78 }],
  [{ w: 44 }, { w: 22, kind: 'hotel', name: 'فندق سمو العرب', floors: 6 }, { w: 32 }],
]

const named = (id: string, rect: Rect, face: Lot['face'], b: Block): Lot => ({
  id, rect, face, style: 'shop', floors: b.floors ?? 4, groundH: SHOP_H, height: SHOP_H + ((b.floors ?? 4) - 1) * FLOOR_H, tint: 5, win: 0, accent: 3, tank: false, kind: b.kind, name: b.name,
})

function routeLots(rng: () => number): Lot[] {
  const out: Lot[] = []
  const row = (r: Row) => out.push(...splitRow(r, rng))
  const blocks = (id: string, x: [number, number], z0: number, z1: number, face: 'E' | 'W', list: Block[]) => {
    let z = z0
    list.forEach((b, i) => {
      const end = i === list.length - 1 ? z1 : z + b.w
      const rect = R(x[0], x[1], z, end)
      if (b.kind) out.push(named(`${id}:${b.kind}${i}`, rect, face, b))
      else row({ id: `${id}${'abcd'[i]}`, rect, axis: 'z', face, style: 'shop' })
      z = end
    })
  }
  const west = segments('W', -409, NORTH.z1)
  west.slice(0, 3).forEach(([z0, z1], i) => blocks(`rt-bw${i}`, WEST_ROW, z0, z1, 'E', WEST_BLOCKS[i]))
  segments('E', NORTH.z0, NORTH.z1).forEach(([z0, z1], i) => blocks(`rt-be${i}`, EAST_ROW, z0, z1, 'W', EAST_BLOCKS[i]))
  // behind the garden, and the houses that close it to the south
  row({ id: 'rt-garden', rect: R(16, 34, west[3][0], NORTH.z1), axis: 'z', face: 'E', style: 'flats' })
  row({ id: 'rt-garden-s', rect: R(16, 50, NORTH.z1, -56), axis: 'x', face: 'N', style: 'flats' })
  // the blind end of every side street
  for (const s of SIDE_STREETS) {
    const r = s.rect
    if (s.side === 'W') row({ id: `rt-end-${s.id}`, rect: R(r.x0 - 12, r.x0, r.z0, r.z1), axis: 'z', face: 'E', style: 'closing' })
    else row({ id: `rt-end-${s.id}`, rect: R(r.x1, EAST_ROW[1], r.z0, r.z1), axis: 'z', face: 'W', style: 'closing' })
  }
  // the roundabout is closed to the north and east (the 1st and 2nd exits do not lead anywhere yet)
  row({ id: 'rt-plaza-n', rect: R(PLAZA.x0, PLAZA.x1, -460, PLAZA.z0), axis: 'x', face: 'S', style: 'closing' })
  row({ id: 'rt-plaza-e', rect: R(PLAZA.x1, EAST_ROW[1], PLAZA.z0, PLAZA.z1), axis: 'z', face: 'W', style: 'closing' })
  // Al-Shaab Street runs through Inma City: rows of equal blocks of flats set back from the road, garden walls between them,
  // a mosque; the university compound stands on the north side between x -200 and -120
  const inma = (id: string, x0: number, x1: number, z0: number, z1: number, face: 'N' | 'S', mosqueAt = -1) => {
    const GAP = 5
    const n = Math.max(1, Math.round((x1 - x0 + GAP) / (19 + GAP)))
    const w = (x1 - x0 + GAP) / n - GAP
    for (let i = 0; i < n; i++) {
      const a = x0 + i * (w + GAP)
      const mosque = i === mosqueAt
      const floors = mosque ? 2 : [5, 5, 4, 5, 4][Math.floor(rng() * 5)]
      out.push({
        id: `${id}:${i}`, rect: R(a, a + w, z0, z1), face, style: 'flats', floors, groundH: FLOOR_H, height: floors * FLOOR_H, tint: [1, 5, 1, 0][Math.floor(rng() * 4)], win: 0,
        accent: Math.floor(rng() * 5), tank: true, ...(mosque ? { kind: 'mosque' as const, name: 'مسجد' } : {}),
      })
    }
  }
  const nz0 = -460
  const nf = SHAAB.pavN[0] - VERGE
  const sf = SHAAB.pavS[1] + VERGE
  inma('rt-sn-a', SHAAB.x0, UNI.compound.x0, nz0, nf, 'S')
  inma('rt-sn-b', UNI.compound.x1, SHAAB.x1 - 6, nz0, nf, 'S')
  row({ id: 'rt-sn-c', rect: R(SHAAB.x1 - 6, SHAAB.x1, nz0, SHAAB.pavN[0]), axis: 'x', face: 'S', style: 'closing' })
  inma('rt-ss', SHAAB.x0, WEST_ROW[0], sf, sf + 16, 'N', 7)
  // the west end of the street
  row({ id: 'rt-sw', rect: R(-256, SHAAB.x0, nz0, sf + 16), axis: 'z', face: 'E', style: 'closing' })
  return out
}

export const ROUTE_LOTS: Lot[] = routeLots(mulberry32(2024))

/** Garden walls that close the gaps between the blocks of Inma, and the fence round the public garden. */
export const INMA_WALLS: Rect[] = ['rt-sn-a', 'rt-sn-b', 'rt-ss'].flatMap((id) => {
  const lots = ROUTE_LOTS.filter((l) => l.id.startsWith(`${id}:`))
  return lots.slice(1).map((l, i) => (id === 'rt-ss' ? R(lots[i].rect.x1, l.rect.x0, l.rect.z0, l.rect.z0 + 0.25) : R(lots[i].rect.x1, l.rect.x0, l.rect.z1 - 0.25, l.rect.z1)))
})
export const INMA_WALL_H = 2.2
export const GARDEN_FENCE: Rect[] = (() => {
  const g = GARDEN.rect
  const t = 0.24
  return [
    R(g.x0, g.x0 + t, g.z0, g.z1),
    R(g.x0 + t, g.x1 - t, g.z0, g.z0 + t),
    R(g.x0 + t, g.x1 - t, g.z1 - t, g.z1),
    R(g.x1 - t, g.x1, g.z0, GARDEN.gate[0]),
    R(g.x1 - t, g.x1, GARDEN.gate[1], g.z1),
  ]
})()

/** The open strips along Ninety Street (north part) and the verges of Al-Shaab Street. */
export const ROUTE_FRONTS: Front[] = (() => {
  const out: Front[] = []
  const x0 = WEST_ROW[1]
  segments('W', -409, NORTH.z1).forEach(([z0, z1], i) => {
    if (i === 3) out.push({ kind: 'tile', rect: R(34, BOULEVARD.x0, z0, z1) })
    else out.push({ kind: i === 1 ? 'sand' : 'park', rect: R(x0 + 2.4, BOULEVARD.x0, z0, z1) }, { kind: 'tile', rect: R(x0, x0 + 2.4, z0, z1) })
  })
  segments('E', NORTH.z0, NORTH.z1).forEach(([z0, z1], i) => out.push({ kind: i % 2 ? 'sand' : 'park', rect: R(BOULEVARD.x1, EAST_ROW[0] - 2.4, z0, z1) }, { kind: 'tile', rect: R(EAST_ROW[0] - 2.4, EAST_ROW[0], z0, z1) }))
  return out
})()

// ---------------------------------------------------------------------------------------------
// Parked cars: rows across the open strips, a few along the verges of Al-Shaab Street.
// ---------------------------------------------------------------------------------------------

export type ParkedKind = 'sedan' | 'suv' | 'bus'
export interface Parked {
  kind: ParkedKind
  x: number
  z: number
  heading: number
  color: number
}
export const PARKED_SIZE: Record<ParkedKind, { hw: number; hl: number; h: number }> = { sedan: { hw: 0.88, hl: 2.25, h: 1.45 }, suv: { hw: 0.94, hl: 2.4, h: 1.8 }, bus: { hw: 0.95, hl: 2.45, h: 2.05 } }

export const PARKED: Parked[] = (() => {
  const rng = mulberry32(791206)
  const out: Parked[] = []
  const kinds: ParkedKind[] = ['sedan', 'sedan', 'suv', 'sedan', 'bus', 'suv', 'sedan']
  const put = (x: number, z: number, heading: number) => {
    const kind = kinds[Math.floor(rng() * kinds.length)]
    out.push({ kind, x, z, heading: heading + (rng() - 0.5) * 0.09, color: Math.floor(rng() * 12) })
  }
  /** Side by side, nose to the shops, with gaps where nobody parks. */
  const across = (x: number, z0: number, z1: number, heading: number, full: number) => {
    for (let z = z0 + 3; z < z1 - 2.5; z += 2.9) if (rng() < full) put(x + (rng() - 0.5) * 0.5, z, heading)
  }
  segments('W', -409, NORTH.z1).slice(0, 3).forEach(([z0, z1], i) => across(WEST_ROW[1] + 5.4, z0 + 4, z1, -Math.PI / 2, [0.5, 0.3, 0.55][i]))
  segments('E', NORTH.z0, NORTH.z1).forEach(([z0, z1], i) => across(EAST_ROW[0] - 5.4, z0, z1, Math.PI / 2, [0.4, 0.5, 0.45, 0.4][i]))
  across(EAST_ROW[0] - 5.4, -66, -14, Math.PI / 2, 0.45)
  across(EAST_ROW[0] - 5.4, 13, 31, Math.PI / 2, 0.5)
  for (let x = 20; x > SHAAB.x0 + 14; x -= 13) if (rng() < 0.6) put(x, SHAAB.pavS[1] + 2.6, Math.PI / 2)
  for (let x = 44; x > UNI.compound.x1 + 6; x -= 15) if (rng() < 0.5) put(x, SHAAB.pavN[0] - 2.6, -Math.PI / 2)
  return out
})()

// ---------------------------------------------------------------------------------------------
// Props: lamps and palms in the median, palms and lamps along Al-Shaab Street, the roundabout's island.
// ---------------------------------------------------------------------------------------------

const MEDIAN_X = (BOULEVARD.median[0] + BOULEVARD.median[1]) / 2

/** Lamps and palms in the median, continuing the pattern of Ninety Street at the old end (z -27 is a lamp). */
export const NORTH_LAMPS: { x: number; z: number }[] = []
export const NORTH_PALMS: { x: number; z: number; h: number }[] = []
for (let k = 1; -27 - 9 * k >= NORTH.z0 + 9; k++) {
  const z = -27 - 9 * k
  if (k % 2 === 0) NORTH_LAMPS.push({ x: MEDIAN_X, z })
  else NORTH_PALMS.push({ x: MEDIAN_X, z, h: 5 + ((k * 7) % 5) * 0.2 })
}

/** Steel gantries over the road with blue direction boards, as on the satellite pictures. */
export const GANTRIES: { z: number; text: [string, string] }[] = [
  { z: -152, text: ['مدينة إنماء', 'الشيخ عثمان'] },
  { z: -312, text: ['مدينة الشعب', 'المنصورة'] },
]
export const GANTRY_POSTS = [BOULEVARD.x0 + 0.6, BOULEVARD.x1 - 0.6]
/** Zebra crossings of Ninety Street, north part (metres along z). */
export const ZEBRAS = [-104, -262]

/** Palms on the south pavement of Al-Shaab Street, lamps (one arm over the road) on the north one. */
export const SHAAB_PALMS: { x: number; z: number; h: number }[] = []
for (let x = 40, k = 0; x > SHAAB.x0 + 8; x -= 24, k++) SHAAB_PALMS.push({ x, z: (SHAAB.pavS[0] + SHAAB.pavS[1]) / 2, h: 4.6 + (k % 3) * 0.4 })
export const SHAAB_LAMPS: { x: number; z: number }[] = []
for (let x = 30; x > SHAAB.x0 + 8; x -= 36) if (x < UNI.gate.x0 - 12 || x > UNI.gate.x1 + 12) SHAAB_LAMPS.push({ x, z: SHAAB.pavN[1] - 0.8 })

// ---------------------------------------------------------------------------------------------
// The whole world: bounds, colliders
// ---------------------------------------------------------------------------------------------

/** The playable area: the neighbourhood of Stage 5 plus the route north and west. */
export const ROUTE_BOUNDS: Bounds = { minX: -256, maxX: 124, minZ: -552, maxZ: 33.2 }

const box = (r: Rect, height: number): Collider => ({
  kind: 'box',
  x: (r.x0 + r.x1) / 2,
  z: (r.z0 + r.z1) / 2,
  hw: (r.x1 - r.x0) / 2,
  hd: (r.z1 - r.z0) / 2,
  height,
})

export const ROUTE_COLLIDERS: Collider[] = [
  ...ROUTE_LOTS.map((l) => box(l.rect, l.height + PARAPET_H)),
  ...INMA_WALLS.map((r) => box(r, INMA_WALL_H)),
  ...GARDEN_FENCE.map((r) => box(r, GARDEN.fenceH)),
  { kind: 'circle', x: GARDEN.fountain.x, z: GARDEN.fountain.z, r: GARDEN.fountain.r, height: 0.7 },
  ...GANTRIES.flatMap((g) => GANTRY_POSTS.map((x): Collider => ({ kind: 'circle', x, z: g.z, r: 0.2, height: 6 }))),
  ...PARKED.map((p): Collider => {
    const s = PARKED_SIZE[p.kind]
    const alongX = Math.abs(Math.sin(p.heading)) > 0.7
    return { kind: 'box', x: p.x, z: p.z, hw: alongX ? s.hl : s.hw, hd: alongX ? s.hw : s.hl, height: s.h }
  }),
  ...UNI_COLLIDERS,
  { kind: 'circle', x: ISLAND.x, z: ISLAND.z, r: ISLAND.r, height: 1.2 },
  ...NORTH_LAMPS.map((l): Collider => ({ kind: 'circle', x: l.x, z: l.z, r: LAMP_R, height: 6.5 })),
  ...NORTH_PALMS.map((p): Collider => ({ kind: 'circle', x: p.x, z: p.z, r: PALM_R, height: p.h })),
  ...SHAAB_PALMS.map((p): Collider => ({ kind: 'circle', x: p.x, z: p.z, r: PALM_R, height: p.h })),
  ...SHAAB_LAMPS.map((l): Collider => ({ kind: 'circle', x: l.x, z: l.z, r: LAMP_R, height: 6.5 })),
]

/** What only the camera must keep out of: the upper floors of the university over its hollow ground floor. */
export const ROUTE_CAMERA_COLLIDERS: Collider[] = UNI_CAMERA_COLLIDERS
/** What only the car bumps into: the steps, which she can walk up but a car cannot. */
export const ROUTE_CAR_COLLIDERS: Collider[] = UNI_CAR_COLLIDERS

/** Everything she or the car can bump into, from the bedroom to the university's courtyard. */
export const WORLD_COLLIDERS: Collider[] = [...HOME_COLLIDERS, ...STREET_COLLIDERS, ...ROUTE_COLLIDERS]

// ---------------------------------------------------------------------------------------------
// Where she is
// ---------------------------------------------------------------------------------------------

const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1

/** Zone names for the HUD: the route's places first, then the neighbourhood's (street/streetLayout.ts). */
export function worldZoneAt(x: number, z: number): ZoneId {
  const campus = campusZoneAt(x, z)
  if (campus) return campus
  if (inRect(UNI.compound, x, z)) return 'university'
  if (inRect(PLAZA, x, z)) return 'junction'
  if (x >= SHAAB.x0 && x <= SHAAB.x1 && z >= SHAAB.pavN[0] - VERGE && z <= SHAAB.pavS[1] + (x < WEST_ROW[0] ? VERGE : 0)) return 'shaab'
  if (z < NORTH.z1 && z > PLAZA.z1 && x > BOULEVARD.x0 - FRONT_W && x < BOULEVARD.x1 + FRONT_E && !SIDE_STREETS.some((s) => inRect(s.rect, x, z))) return 'boulevard'
  return zoneAt(x, z)
}

/** True once she is inside the university's gate: the drive is over. */
export function atUniversity(x: number, z: number): boolean {
  return inRect(UNI.compound, x, z)
}

// ---------------------------------------------------------------------------------------------
// The drive: a polyline from the home's gate to the forecourt, and what to tell the player along it.
// ---------------------------------------------------------------------------------------------

const ringPoint = (deg: number): [number, number] => [ISLAND.x + RING_R * Math.sin((deg * Math.PI) / 180), ISLAND.z + RING_R * Math.cos((deg * Math.PI) / 180)]

/** Right-hand traffic: north on Ninety Street is the east carriageway, its middle lane. */
const NORTH_LANE_X = (ce[0] + ce[1]) / 2
/** Counter-clockwise round the island from just past the south (30 degrees) to the west exit (250 degrees). */
const RING_DEGREES = [30, 52, 74, 96, 118, 140, 162, 184, 206, 228, 250]

export const ROUTE: [number, number][] = [
  [2.5, 7.6],
  [70, 7.6],
  // across the median where the lamp (z 9) and the palm (z 0) leave a 9 m gap
  [MEDIAN_X, 4.5],
  [NORTH_LANE_X, -4],
  [NORTH_LANE_X, PLAZA.z1 + 9],
  ...RING_DEGREES.map(ringPoint),
  [60, SHAAB.laneZ],
  [UNI.gate.cx, SHAAB.laneZ],
  [UNI.gate.cx, UNI.arrival.z],
]

/** Indices of the route's corners: where the lane ends, the gap in the median, the carriageway, the ring, the gate. */
export const ROUTE_AT = { turn: 1, gap: 2, north: 3, approach: 4, ringStart: 5, ringEnd: 5 + RING_DEGREES.length - 1, shaabEnd: 5 + RING_DEGREES.length, gateTurn: 5 + RING_DEGREES.length + 1, arrival: 5 + RING_DEGREES.length + 2 }

const LEGS: number[] = [0]
for (let i = 1; i < ROUTE.length; i++) LEGS.push(LEGS[i - 1] + Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1]))
/** Length of the drive in metres. */
export const ROUTE_LENGTH = LEGS[LEGS.length - 1]
/** Metres along the route to its n-th corner. */
export const ROUTE_LEGS: readonly number[] = LEGS

/** The point on the route `s` metres from its start. */
export function routePoint(s: number): [number, number] {
  const t = Math.max(0, Math.min(ROUTE_LENGTH, s))
  let i = 1
  while (i < ROUTE.length - 1 && LEGS[i] < t) i++
  const span = LEGS[i] - LEGS[i - 1] || 1
  const k = (t - LEGS[i - 1]) / span
  return [ROUTE[i - 1][0] + (ROUTE[i][0] - ROUTE[i - 1][0]) * k, ROUTE[i - 1][1] + (ROUTE[i][1] - ROUTE[i - 1][1]) * k]
}

export interface RouteFix {
  /** Metres along the route of the nearest point. */
  s: number
  /** How far she is from the route. */
  off: number
}

/** Nearest point on the route to (x, z). */
export function projectOnRoute(x: number, z: number): RouteFix {
  let best: RouteFix = { s: 0, off: Infinity }
  for (let i = 1; i < ROUTE.length; i++) {
    const [ax, az] = ROUTE[i - 1]
    const [bx, bz] = ROUTE[i]
    const dx = bx - ax
    const dz = bz - az
    const len2 = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2))
    const off = Math.hypot(x - (ax + dx * t), z - (az + dz * t))
    if (off < best.off) best = { s: LEGS[i - 1] + t * Math.sqrt(len2), off }
  }
  return best
}

/** How far ahead along the route the arrow looks. */
export const LOOKAHEAD = 22

/** Route position where each instruction starts (found by name from the polyline, not typed in). */
const sOf = (index: number) => LEGS[index]
export const ROUTE_STEPS: { s: number; text: string }[] = [
  { s: 0, text: 'Drive east along the lane to Ninety Street' },
  { s: sOf(ROUTE_AT.turn) - 6, text: 'Turn left onto Ninety Street, heading north' },
  { s: sOf(ROUTE_AT.north), text: 'Keep going north on Ninety Street' },
  { s: sOf(ROUTE_AT.ringStart) - 110, text: 'Roundabout ahead: take the 3rd exit, Al-Shaab Street' },
  { s: sOf(ROUTE_AT.ringStart) - 12, text: 'Round the island, then the 3rd exit: Al-Shaab Street' },
  { s: sOf(ROUTE_AT.ringEnd) + 1, text: 'Straight on along Al-Shaab Street' },
  { s: ROUTE_LENGTH - 90, text: 'The university gate is on your right' },
]

/** The instruction for a place `s` metres along the route. */
export function instructionAt(s: number): string {
  let text = ROUTE_STEPS[0].text
  for (const step of ROUTE_STEPS) if (s >= step.s) text = step.text
  return text
}

/** Metres left to the forecourt, measured along the route and from where she is now. */
export function remainingFrom(x: number, z: number): number {
  const fix = projectOnRoute(x, z)
  return Math.max(0, ROUTE_LENGTH - fix.s) + fix.off
}

/**
 * The arrow on the HUD: degrees clockwise from straight ahead (the way the camera looks, `yaw` in radians
 * with 0 facing south) to the place `LOOKAHEAD` metres further along the route. Pure, so it is tested.
 */
export function arrowDegrees(x: number, z: number, yaw: number): number {
  const fix = projectOnRoute(x, z)
  const [tx, tz] = routePoint(fix.s + LOOKAHEAD)
  const dx = tx - x
  const dz = tz - z
  if (Math.hypot(dx, dz) < 1) return 0
  const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw)
  const right = dx * -Math.cos(yaw) + dz * Math.sin(yaw)
  return (Math.atan2(right, ahead) * 180) / Math.PI
}

// ---------------------------------------------------------------------------------------------
// The clock
// ---------------------------------------------------------------------------------------------

/**
 * The route is a compressed version of the real drive, so the clock goes by distance: a game minute
 * for every 41.7 m on the ground, on foot or by car, once she has left the yard. The whole drive of
 * about 800 m takes about 19 game minutes (07:00 to about 07:19).
 */
export const CLOCK_MIN_PER_M = 0.024

/** Game minutes that moving `metres` at (x, z) takes off the clock (nothing indoors or in the yard). */
export function minutesFor(metres: number, x: number, z: number): number {
  const zone = zoneAt(x, z)
  if (zone === 'home' || zone === 'yard') return 0
  return metres * CLOCK_MIN_PER_M
}
