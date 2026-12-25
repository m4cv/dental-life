// The 3D car (Stage 6): a small five-door hatchback built from code, in the spirit of the two reference
// photographs (a tall, short-nosed city car in light blue with silver wheels). It is NOT a copy of either
// car and carries no badge: the body is a smooth shell through cross-sections from tail to nose, the windows
// lie on that shell, and the rest is boxes and lathes. Everything static is merged into a handful of
// meshes (one per material); only the wheels, the lights and a seated driver move.
//
// Local axes: the car faces +z (so `rotation.y = heading` is right), up is +y, and the driver's side
// (the left) is +x. The origin is on the ground halfway between the axles.
import { BufferAttribute, BufferGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, TorusGeometry, Vector2 } from 'three'
import { Batch, disposeGroup, type V3 } from '../home/sceneBuilder.ts'
import { CAR, type CarState } from './carPhysics.ts'

import { glows } from '../environment/glow.ts'

export interface CarModel {
  group: Group
  /** Moves the car to `car` and animates the wheels, the lean and the lights. `dt` is the frame time. */
  place: (car: CarState, dt: number) => void
  /** Where the figure at the wheel goes: the floor under the driver's seat, facing +z. */
  driver: Group
  /** Shows the figure at the wheel (while she drives). */
  setDriverVisible: (visible: boolean) => void
  dispose: () => void
}

/** The paint: a light blue between the two reference cars (the older one sky blue, the newer one periwinkle). */
export const CAR_PAINT = '#7fa8e8'

const HALF = CAR.length / 2
const WHEEL_X = CAR.track / 2
const AXLE_Z = CAR.wheelbase / 2
const ARCH_R = 0.46
const ARCH_V = 0.3
const BODY_BOTTOM = 0.26

/** Straight-line interpolation through (forward, value) pairs, eased at the joints so the panels flow into one another. */
function along(pts: ReadonlyArray<readonly [number, number]>, z: number): number {
  if (z <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) {
    if (z > pts[i][0]) continue
    const [z0, v0] = pts[i - 1]
    const [z1, v1] = pts[i]
    return v0 + ((v1 - v0) * (z - z0)) / (z1 - z0)
  }
  return pts[pts.length - 1][1]
}
/** The same, averaged over a few centimetres: rounds every corner of the outline. */
function flowing(pts: ReadonlyArray<readonly [number, number]>, z: number, r: number): number {
  let sum = 0
  for (let i = -3; i <= 3; i++) sum += along(pts, z + (i / 3) * r)
  return sum / 7
}

/** Height of the car's middle line from the tail to the nose: hatch, roof, windscreen, bonnet. */
const TOP: ReadonlyArray<readonly [number, number]> = [[-HALF, 0.94], [-HALF + 0.1, 1.0], [-1.3, 1.44], [-0.9, 1.5], [-0.1, 1.51], [0.28, 1.47], [0.92, 1.02], [1.45, 0.92], [HALF - 0.05, 0.8], [HALF, 0.74]]
const BELT = 0.98
const HALF_W = CAR.width / 2

const topAt = (z: number) => flowing(TOP, z, 0.09)
const beltAt = (z: number) => Math.min(BELT, topAt(z) - 0.05)
/** Half the width at the widest point of the section: the plan of the car is rounded at the nose and the tail. */
function widthAt(z: number): number {
  const k = Math.max(0, (Math.abs(z) - (HALF - 0.5)) / 0.5)
  return HALF_W * (1 - 0.17 * k * k * k)
}
/** Half the width of the lower body at height y: fullest at the door handles, tucked in at the sill. */
const bodySide = (z: number, y: number) => widthAt(z) * (1 - 0.055 * ((y - 0.72) / 0.4) ** 2)
/** The upper body (glass house or bonnet) at angle t from the belt line (0) to the middle line (π/2). */
function upper(z: number, t: number): [number, number] {
  const belt = beltAt(z)
  const rise = topAt(z) - belt
  const y = belt + rise * Math.sin(t) ** 0.62
  const lean = 1 - 0.44 * Math.max(0, y - belt)
  return [bodySide(z, belt) * 0.985 * Math.cos(t) ** 0.42 * lean, y]
}

/** The lower edge of the side: the sill, arched over the wheels. */
function sillAt(z: number): number {
  for (const c of [AXLE_Z, -AXLE_Z]) {
    const d = Math.abs(z - c)
    if (d < ARCH_R) return Math.max(BODY_BOTTOM, ARCH_V + Math.sqrt(ARCH_R * ARCH_R - d * d))
  }
  return BODY_BOTTOM
}

/** A smooth surface through a grid of points (rows of equal length), with shared normals. */
function sheet(rows: V3[][]): BufferGeometry {
  const n = rows[0].length
  const g = new BufferGeometry()
  const pos = new Float32Array(rows.length * n * 3)
  const uv = new Float32Array(rows.length * n * 2)
  rows.forEach((row, j) => row.forEach((p, i) => {
    pos.set(p, (j * n + i) * 3)
    uv.set([i / (n - 1), j / (rows.length - 1)], (j * n + i) * 2)
  }))
  const idx: number[] = []
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) {
    const a = j * n + i
    idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n)
  }
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** The shell: cross-sections from the tail to the nose, each running from the right sill over the roof to the left sill. */
function bodyGeometry(): BufferGeometry {
  const stations: number[] = []
  for (let i = 0; i <= 92; i++) stations.push(-HALF + (CAR.length * i) / 92)
  const section = (z: number, inset = 0): V3[] => {
    const half: V3[] = []
    const lo = sillAt(z)
    const belt = beltAt(z)
    for (let i = 0; i <= 8; i++) {
      const y = lo + ((belt - lo) * i) / 8
      half.push([bodySide(z, y), y, z])
    }
    for (let i = 1; i <= 14; i++) {
      const [x, y] = upper(z, ((i / 14) * Math.PI) / 2)
      half.push([x, y, z])
    }
    const mid = 0.62
    const shrink = (p: V3): V3 => [p[0] * (1 - inset), mid + (p[1] - mid) * (1 - inset), p[2] + Math.sign(z) * inset * 0.22]
    const right = half.map(shrink)
    const left = right.slice(0, -1).reverse().map(([x, y, q]): V3 => [-x, y, q])
    return [...right, ...left]
  }
  const rows: V3[][] = []
  // the ends are rounded over and closed
  for (const k of [1, 0.55, 0.25, 0.1, 0.03]) rows.push(section(-HALF, k).map(([x, y]): V3 => [x, y, -HALF - 0.05 * (1 - (1 - k) ** 6)]))
  for (const z of stations) rows.push(section(z))
  for (const k of [0.03, 0.1, 0.25, 0.55, 1]) rows.push(section(HALF, k).map(([x, y]): V3 => [x, y, HALF + 0.05 * (1 - (1 - k) ** 6)]))
  return sheet(rows)
}

/** A window lying on the glass house: a band of the shell between two lines, a few millimetres outside it. */
function screenGlass(z0: (k: number) => number, z1: (k: number) => number, spread: number): BufferGeometry {
  const rows: V3[][] = []
  for (let j = 0; j <= 10; j++) {
    const row: V3[] = []
    for (let i = 0; i <= 16; i++) {
      const k = (i / 16) * 2 - 1
      const z = z0(Math.abs(k)) + ((z1(Math.abs(k)) - z0(Math.abs(k))) * j) / 10
      const t = Math.PI / 2 - Math.abs(k) * spread
      const [x, y] = upper(z, t)
      row.push([x * Math.sign(-k), y + 0.006, z])
    }
    rows.push(row)
  }
  return sheet(rows)
}

/** A side window from its outline in (forward, up), laid on the curved side of the glass house. `s` = +1 left, -1 right. */
function sideGlass(outline: { z0: number; z1: number; lift0: number; lift1: number }, s: 1 | -1): BufferGeometry {
  const rows: V3[][] = []
  for (let j = 0; j <= 6; j++) {
    const row: V3[] = []
    for (let i = 0; i <= 12; i++) {
      const u = i / 12
      const v = j / 6
      // the top edge is shorter than the bottom: the pillars lean
      const z = outline.z0 + outline.lift0 * v + (outline.z1 - outline.lift1 * v - outline.z0 - outline.lift0 * v) * u
      const y0 = BELT + 0.035
      const y1 = Math.max(y0 + 0.02, Math.min(topAt(z) - 0.115, 1.385))
      const y = y0 + (y1 - y0) * v
      const belt = beltAt(z)
      const t = Math.asin(Math.min(1, Math.max(0, (y - belt) / (topAt(z) - belt))) ** (1 / 0.62))
      row.push([s * (upper(z, t)[0] + 0.007), y, z])
    }
    rows.push(s > 0 ? row.reverse() : row)
  }
  return sheet(rows)
}

/** One wheel: a tyre with rounded shoulders, a dished rim and five double spokes. */
function wheel(rim: MeshStandardMaterial, tyre: MeshStandardMaterial, dark: MeshStandardMaterial): Group {
  const b = new Batch()
  const r = CAR.wheelRadius
  const side: V3 = [0, 0, Math.PI / 2] // lathes and cylinders stand along y: lay them along x
  const profile = [[0.2, -0.085], [r - 0.045, -0.1], [r - 0.012, -0.088], [r, -0.06], [r, 0.06], [r - 0.012, 0.088], [r - 0.045, 0.1], [0.2, 0.085]].map(([x, y]) => new Vector2(x, y))
  b.add(tyre, new LatheGeometry(profile, 36), [0, 0, 0], side)
  const dish = [[0.215, -0.092], [0.205, -0.098], [0.19, -0.085], [0.185, -0.02], [0.185, 0.02], [0.19, 0.085], [0.205, 0.098], [0.215, 0.092]].map(([x, y]) => new Vector2(x, y))
  b.add(rim, new LatheGeometry(dish, 32), [0, 0, 0], side, false)
  b.cyl(dark, 0.185, 0.185, 0.05, [0, 0, 0], 24, side, false)
  for (let i = 0; i < 10; i++) {
    const a = (Math.floor(i / 2) * Math.PI * 2) / 5 + (i % 2 ? 0.17 : -0.17)
    b.box(rim, [0.17, 0.022, 0.15], [0, Math.cos(a) * 0.115, Math.sin(a) * 0.115], [a + Math.PI / 2, 0, 0], false)
  }
  b.cyl(rim, 0.05, 0.055, 0.19, [0, 0, 0], 16, side, false)
  return b.build()
}

export function buildCar(paintColor: string = CAR_PAINT): CarModel {
  const paint = new MeshPhysicalMaterial({ color: paintColor, roughness: 0.42, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06, side: DoubleSide })
  const glass = new MeshStandardMaterial({ color: '#0c1116', roughness: 0.05, metalness: 0, envMapIntensity: 1.3, transparent: true, opacity: 0.8, side: DoubleSide })
  const trim = new MeshStandardMaterial({ color: '#17181b', roughness: 0.7, metalness: 0.1 })
  const silver = new MeshStandardMaterial({ color: '#cfd3d9', roughness: 0.28, metalness: 0.8 })
  const tyre = new MeshStandardMaterial({ color: '#1b1b1e', roughness: 0.9, metalness: 0 })
  const lamp = glows(new MeshStandardMaterial({ color: '#f1efe6', roughness: 0.25, metalness: 0.1, emissive: '#fff1c4' }), 0.35, 3.5)
  const tail = new MeshStandardMaterial({ color: '#8c1319', roughness: 0.3, emissive: '#ff2b2b', emissiveIntensity: 0.25 })
  const reverse = new MeshStandardMaterial({ color: '#e9e9e9', roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.1 })
  const plate = new MeshStandardMaterial({ color: '#f3f3f0', roughness: 0.5 })
  const interior = new MeshStandardMaterial({ color: '#25282d', roughness: 0.9 })

  const b = new Batch()
  // ---- the shell ----
  b.add(paint, bodyGeometry(), [0, 0, 0])

  // ---- glass: side windows (two doors a side), windscreen, tailgate window ----
  const sideX = CAR.width / 2 - 0.004
  for (const side of [1, -1] as const) {
    b.add(glass, sideGlass({ z0: -0.09, z1: 0.8, lift0: 0, lift1: 0.52 }, side), [0, 0, 0], [0, 0, 0], false)
    b.add(glass, sideGlass({ z0: -1.22, z1: -0.17, lift0: 0.2, lift1: 0 }, side), [0, 0, 0], [0, 0, 0], false)
  }
  b.add(glass, screenGlass((k) => 0.3 - 0.05 * k, (k) => 0.88 - 0.07 * k, 1.12), [0, 0, 0], [0, 0, 0], false)
  b.add(glass, screenGlass((k) => -1.74 + 0.05 * k, (k) => -1.3 + 0.02 * k, 1.1), [0, 0, 0], [0, 0, 0], false)

  // ---- door seams, handles, mirrors ----
  for (const sx of [-1, 1]) {
    for (const z of [0.76, -0.16, -1.1]) b.box(trim, [0.012, 0.62, 0.014], [sx * (sideX + 0.002), 0.64, z], undefined, false)
    b.box(silver, [0.02, 0.025, 0.14], [sx * (sideX + 0.01), 0.97, 0.28], undefined, false)
    b.box(silver, [0.02, 0.025, 0.14], [sx * (sideX + 0.01), 0.97, -0.62], undefined, false)
    b.box(paint, [0.14, 0.1, 0.16], [sx * (sideX + 0.02), 1.05, 0.62], [0, sx * -0.25, 0], false)
    b.box(trim, [0.04, 0.09, 0.14], [sx * (sideX + 0.02), 1.05, 0.535], [0, sx * -0.25, 0], false)
    b.box(trim, [0.02, 0.05, 2.1], [sx * (sideX + 0.004), 0.3, 0], undefined, false) // side sill
  }

  // ---- front: grille, intake, headlights, fog lights, plate ----
  const nose = HALF + 0.02
  b.box(trim, [0.74, 0.1, 0.05], [0, 0.62, nose + 0.012], undefined, false)
  b.box(silver, [0.76, 0.018, 0.055], [0, 0.675, nose + 0.012], undefined, false)
  b.box(plate, [0.44, 0.12, 0.012], [0, 0.44, HALF + 0.088], undefined, false)
  for (const sx of [-1, 1]) {
    b.cushion(lamp, [0.34, 0.15, 0.16], [sx * 0.54, 0.7, nose - 0.03], 0.05, [0, sx * 0.32, 0], false)
    b.box(lamp, [0.12, 0.05, 0.03], [sx * 0.5, 0.42, HALF + 0.078], undefined, false)
  }
  // ---- rear: tail lights, reverse lights, bumper, plate ----
  const tailZ = -HALF - 0.04
  b.box(plate, [0.44, 0.12, 0.012], [0, 0.66, tailZ - 0.01], undefined, false)
  for (const sx of [-1, 1]) b.cushion(tail, [0.16, 0.3, 0.16], [sx * 0.6, 0.82, tailZ + 0.075], 0.05, [0, sx * -0.35, 0], false)
  b.box(reverse, [0.12, 0.045, 0.03], [0.5, 0.45, -HALF - 0.078], undefined, false)
  b.box(reverse, [0.12, 0.045, 0.03], [-0.5, 0.45, -HALF - 0.078], undefined, false)

  // ---- painted bumpers with a dark lip, wrapped round the ends ----
  for (const end of [1, -1]) {
    b.cushion(paint, [1.34, 0.2, 0.2], [0, 0.44, end * (HALF - 0.02)], 0.07, undefined, false)
    b.cushion(trim, [1.3, 0.12, 0.2], [0, 0.3, end * (HALF - 0.035)], 0.04, undefined, false)
    for (const sx of [-1, 1]) {
      b.cushion(paint, [0.3, 0.2, 0.2], [sx * 0.66, 0.44, end * (HALF - 0.085)], 0.07, [0, end * sx * 0.55, 0], false)
      b.cushion(trim, [0.3, 0.12, 0.2], [sx * 0.64, 0.3, end * (HALF - 0.1)], 0.04, [0, end * sx * 0.55, 0], false)
    }
  }
  // ---- underneath and inside ----
  b.box(trim, [1.3, 0.1, 3.2], [0, 0.22, 0], undefined, false)
  for (const z of [AXLE_Z, -AXLE_Z]) b.cyl(trim, 0.4, 0.4, 1.3, [0, ARCH_V, z], 18, [0, 0, Math.PI / 2], false) // wheel wells
  b.box(interior, [1.3, 0.06, 2.3], [0, 0.42, -0.1], undefined, false) // floor
  b.box(interior, [1.3, 0.22, 0.42], [0, 0.93, 0.62], undefined, false) // dashboard
  b.box(interior, [0.42, 0.52, 0.4], [0.38, 0.6, -0.12], undefined, false) // driver's seat
  b.box(interior, [0.42, 0.52, 0.4], [-0.38, 0.6, -0.12], undefined, false)
  b.box(interior, [1.3, 0.5, 0.4], [0, 0.58, -0.95], undefined, false) // rear bench

  const bodyGroup = b.build()
  bodyGroup.name = 'car-body'

  // ---- the driver (her model is loaded apart, see world/CarDriver.tsx) and the steering wheel; shown only while she drives ----
  const driver = new Group()
  driver.name = 'car-driver'
  driver.position.set(0.38, 0, 0)
  driver.visible = false
  const wheelRing = new Mesh(new TorusGeometry(0.17, 0.014, 8, 28), interior)
  wheelRing.position.set(0.38, 1.0, 0.36)
  wheelRing.rotation.x = -0.5
  bodyGroup.add(wheelRing)

  // ---- the wheels: a pivot (steering) around a spinner (rolling) ----
  const rimMat = silver
  const wheels: Array<{ pivot: Group; spin: Group; front: boolean }> = []
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pivot = new Group()
      pivot.position.set(sx * WHEEL_X, CAR.wheelRadius, sz * AXLE_Z)
      const spin = new Group()
      const w = wheel(rimMat, tyre, trim)
      spin.add(w)
      pivot.add(spin)
      wheels.push({ pivot, spin, front: sz > 0 })
    }
  }

  const lean = new Group() // the body leans on its springs; the wheels stay on the road
  lean.add(bodyGroup, driver)
  const group = new Group()
  group.name = 'car'
  group.add(lean)
  for (const w of wheels) group.add(w.pivot)

  let lastSpeed = 0
  const place = (car: CarState, dt: number): void => {
    group.position.set(car.x, 0, car.z)
    group.rotation.y = car.heading
    const angle = car.odometer / CAR.wheelRadius
    for (const w of wheels) {
      w.spin.rotation.x = angle
      w.pivot.rotation.y = w.front ? car.steer : 0
    }
    // lean: nose dips when braking, squats when accelerating, rolls outward in a bend
    const accel = dt > 1e-4 ? (car.speed - lastSpeed) / dt : 0
    lastSpeed = car.speed
    const pitchGoal = Math.max(-0.035, Math.min(0.035, accel * 0.004))
    const rollGoal = Math.max(-0.05, Math.min(0.05, car.yawRate * car.speed * 0.0035))
    const k = 1 - Math.exp(-8 * Math.min(dt, 0.1))
    lean.rotation.x += (pitchGoal - lean.rotation.x) * k
    lean.rotation.z += (rollGoal - lean.rotation.z) * k
    tail.emissiveIntensity = car.braking ? 3 : 0.25
    reverse.emissiveIntensity = car.speed < -0.1 ? 2.5 : 0.1
  }

  return {
    group,
    driver,
    place,
    setDriverVisible: (visible) => {
      driver.visible = visible
    },
    dispose: () => disposeGroup(group),
  }
}
