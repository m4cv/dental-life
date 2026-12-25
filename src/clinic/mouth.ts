// The close-up of the mouth (Stage 11), built in code: a dental arch in centimetres with real tooth widths, gums that follow the
// teeth, and one tooth that can be decayed, cut, filled, crowned or taken out. `MouthLook` says how it stands; nothing here knows the rules.
//
// Frame: y up out of the gum, +z towards the lips; the patient's right is −x (seen from the front). A tooth's own frame: +x distal,
// +y out of the gum, +z towards the cheek. The upper arch is the same thing turned over.
import {
  AmbientLight, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, Matrix4,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, Points, PointsMaterial, Raycaster, RingGeometry, Scene, SphereGeometry, SpotLight, TorusGeometry,
  TubeGeometry, Vector2, Vector3, type Object3D, type Texture,
} from 'three'
import type { MouthLook, Site } from './types.ts'
import type { ToolId } from './tools.ts'
import { buildTool } from './toolModels.ts'

const LOWER = { w: [0.53, 0.59, 0.68, 0.7, 0.72, 1.1, 1.05], h: [0.88, 0.9, 1.02, 0.82, 0.78, 0.72, 0.68], b: [0.6, 0.62, 0.75, 0.77, 0.82, 1.03, 1.0] }
const UPPER = { w: [0.86, 0.66, 0.76, 0.7, 0.67, 1.02, 0.95], h: [1.04, 0.92, 1.0, 0.84, 0.78, 0.74, 0.7], b: [0.7, 0.62, 0.8, 0.9, 0.9, 1.1, 1.08] }
/** Half of the arch, from the middle to behind the last molar. */
const HALF = [[0, 0], [0.8, -0.12], [1.55, -0.62], [2.05, -1.45], [2.4, -2.5], [2.65, -3.7], [2.78, -4.9], [2.8, -5.9]]

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const noise = (x: number, y: number, z: number) => Math.sin(x * 7.1 + y * 3.3) * Math.sin(y * 5.7 + z * 6.1 + 1.3) * Math.sin(z * 8.3 + x * 2.9 + 2.1)
const col = (hex: string) => new Color(hex)
const ENAMEL = col('#eee5d0')
const NECK = col('#e0c998')
const ROOT = col('#d3b27c')
const DENTINE = col('#dfb573')
const DECAY = col('#3a2214')
const SOFT = col('#7d4a22')
const PULP = col('#7c1f24')
const FROST = col('#fbfbf8')
const GEL = col('#2f6fd8')
const RESIN = col('#f0e8d6')
const CEMENT = col('#f6f4ee')
const GUTTA = col('#e07f5a')
const PLAQUE = col('#e6d68f')
const TARTAR = col('#a98a4e')

interface Slot {
  fdi: number
  /** 1..7 from the middle. */
  n: number
  a: number
  b: number
  h: number
  at: number
  matrix: Matrix4
  missing: boolean
}

const RINGS = 42
const SEGS = 60

/** Cusps and grooves of the biting surface, as a height (cm) over a flat top; u and v run from −1 to 1. */
function relief(n: number, u: number, v: number): number {
  const bump = (x: number, z: number, s: number) => Math.exp(-((u - x) ** 2 + (v - z) ** 2) / (s * s))
  const line = (d: number, s: number) => Math.exp(-(d * d) / (s * s))
  if (n >= 6) {
    const cusps = Math.max(bump(-0.5, 0.52, 0.42), bump(0.1, 0.56, 0.4), 0.8 * bump(0.6, 0.36, 0.36), 1.06 * bump(-0.46, -0.54, 0.42), bump(0.36, -0.55, 0.42))
    const groove = line(v + 0.05 * Math.sin(u * 5), 0.09) * smooth(0.95, 0.5, Math.abs(u)) + line(u + 0.2, 0.07) * smooth(0.05, 0.4, v) + line(u - 0.36, 0.07) * smooth(0.1, 0.4, v) + line(u + 0.04, 0.07) * smooth(0.05, 0.4, -v)
    return 0.2 * cusps - 0.055 * Math.min(1.2, groove) - 0.1
  }
  if (n >= 4) return 0.24 * Math.max(bump(0, 0.48, 0.5), 0.72 * bump(-0.08, -0.52, 0.42)) - 0.05 * line(v + 0.06, 0.09) * smooth(0.9, 0.4, Math.abs(u)) - 0.1
  return 0
}

/** Writes one tooth into its geometry. `own` is false for the neighbours: they only show plaque, calculus and gum changes. */
function shapeTooth(g: BufferGeometry, s: Slot, L: MouthLook, own: boolean, box: 'occlusal' | 'distal'): void {
  const pos = g.getAttribute('position') as BufferAttribute
  const color = g.getAttribute('color') as BufferAttribute
  const front = s.n <= 3
  const canine = s.n === 3
  const A = s.a / 2
  const B = s.b / 2
  const H = s.h
  const c = new Color()
  const back = Math.max(L.fill, L.temp)
  let i = 0
  for (let r = 0; r <= RINGS; r++) {
    const t = r / RINGS
    const top = 0.6
    const q = Math.min(1, t / top)
    const down = clamp((t - top) / (1 - top))
    // the outline leaves the top, is widest a third of the way down, and narrows to the neck and the root
    const wide = t <= top ? 0.82 * q : 0.82 + 0.18 * Math.sin(Math.min(1, down / 0.42) * (Math.PI / 2)) - 0.26 * smooth(0.36, 1, down)
    const y0 = t <= top ? H * (1 - 0.09 * q ** 7) : H * 0.91 - (H * 0.91 + 0.55) * down
    for (let k = 0; k <= SEGS; k++) {
      const th = (k / SEGS) * Math.PI * 2
      const cx = Math.cos(th)
      const cz = Math.sin(th)
      const e = front ? 2.3 : 3
      const rim = (Math.abs(cx) ** e + Math.abs(cz) ** e) ** (-1 / e)
      const u = cx * rim * wide
      let v = cz * rim * wide
      let y = y0
      let x = u * A
      let z: number
      const up = clamp(y / H)
      if (front) {
        // a front tooth is a blade: thick at the neck, thin at the edge
        const thin = 1 - 0.76 * smooth(0.15, 1, up)
        z = v * B * thin + 0.1 * B * (1 - up)
        if (canine) y -= H * 0.2 * Math.abs(u) * smooth(0.6, 1, up)
        else y -= H * 0.035 * u * u * smooth(0.6, 1, up)
        x *= 1 + 0.06 * up
      } else {
        z = v * B
        y += relief(s.n, u, v) * smooth(1.0, 0.72, wide) * (t <= top ? 1 : 1 - smooth(0, 0.25, down))
      }
      const upNow = clamp(y / H)
      c.copy(ENAMEL).lerp(NECK, 0.75 * smooth(0.42, 0.02, upNow))
      if (front) c.lerp(FROST, 0.18 * smooth(0.8, 1, upNow))
      if (y < 0.02) c.lerp(ROOT, smooth(0.02, -0.12, y))
      if (!front) c.multiplyScalar(1 - 0.16 * clamp(-relief(s.n, u, v) * 7 - 0.35) * smooth(1, 0.7, wide) * (t <= top ? 1 : 0))
      const grain = noise(x * 3, y * 3, z * 3)
      if (own && !front) {
        const inTop = t <= top ? 1 : 0
        const isle = 1 - smooth(0.86, 1.02, ((Math.abs(u) / 0.56) ** 4 + (Math.abs(v) / 0.34) ** 4) ** 0.25 + 0.06 * grain)
        const ditch = box === 'distal' ? smooth(0.24, 0.34, u) * (1 - smooth(0.36, 0.42, Math.abs(v))) : 0
        // decay: dark in the grooves, a shadow under the far ridge for a two-surface one
        if (L.caries > 0) {
          const dark = Math.max(isle * inTop * (box === 'distal' ? 0.35 : 1), ditch * smooth(0.25, 0.7, upNow)) * L.caries
          c.lerp(SOFT, clamp(dark * 1.2)).lerp(DECAY, clamp(dark * (0.65 + 0.5 * grain)))
          if (box !== 'distal') y -= 0.13 * isle * inTop * L.caries * (1 - L.cavity)
        }
        // broken down to a stump on one side
        if (L.broken > 0) {
          const low = H * (0.36 + 0.14 * Math.sin(u * 4 + v * 3) + 0.07 * grain)
          const lost = smooth(-0.35, 0.1, u + 0.35 * v) * L.broken
          if (y > low) {
            y += (low - y) * lost
            c.lerp(SOFT, 0.8 * lost)
          }
        }
        const depth = Math.max(L.cavity, 0)
        if (depth > 0) {
          const floorTop = H * 0.98 - (0.1 + 0.2 * depth)
          const floorBox = H * 0.98 - (0.16 + 0.34 * depth)
          const cut = Math.max(isle * inTop, ditch) * smooth(0, 0.15, depth)
          const inner = 1 - smooth(0.8, 1.05, ((Math.abs(u + 0.06) / 0.34) ** 3 + (Math.abs(v) / 0.26) ** 3) ** (1 / 3))
          let floor = ditch > 0.5 ? floorBox : floorTop
          if (L.access > 0) floor -= inner * inTop * 0.34 * L.access
          const full = y
          if (y > floor) y += (floor - y) * cut
          const open = clamp(cut * 1.4)
          c.lerp(DENTINE, open * (1 - 0.15 * Math.abs(grain)))
          if (L.access > 0) {
            // three canal openings at the bottom of the chamber
            const mouth = Math.max(...[[-0.26, 0.13], [-0.26, -0.13], [0.14, 0]].map(([a, b]) => 1 - smooth(0.06, 0.12, Math.hypot(u - a, v - b))))
            c.lerp(PULP, 0.25 * inner * L.access * (1 - L.gutta))
            c.lerp(L.gutta > 0.05 ? GUTTA : PULP, clamp(mouth * 1.3) * L.access)
          }
          if (L.etch > 0) c.lerp(L.blue > 0.5 ? GEL : FROST, 0.85 * open * L.etch)
          if (L.bond > 0) c.lerp(FROST, 0.25 * open * L.bond)
          if (back > 0) {
            y += (full - 0.015 - y) * cut * back
            c.lerp(L.temp > L.fill ? CEMENT : RESIN, open * smooth(0.1, 0.8, back))
          }
        } else if (L.fill > 0) c.lerp(CEMENT, isle * inTop * 0.55 * L.fill)
        const cap = Math.max(0, L.prep - L.crown)
        if (L.prep > 0) {
          // the preparation: shorter, tapered, flat-topped, with a shoulder just above the gum
          const inY = H * 0.7 * (upNow / 1) + 0.3 * relief(s.n, u, v) * smooth(0.7, 1, upNow)
          const above = smooth(0.06, 0.13, y)
          y += (inY - y) * cap * above
          const waist = 1 - (0.2 + 0.09 * upNow) * cap * above * smooth(0.35, 1, L.prep)
          x *= waist
          z *= waist
          c.lerp(DENTINE, 0.85 * cap * above)
          if (L.crown > 0) c.lerp(RESIN, 0.7 * L.crown * above)
        }
      }
      if (own && front && L.broken > 0) {
        // the corner is gone along a slanted line
        const line = H * (0.98 - 0.62 * smooth(-0.35, 1, u) - 0.02 * grain)
        if (y > line) {
          y += (line - y) * L.broken
          c.lerp(DENTINE, 0.8 * L.broken)
          if (L.etch > 0) c.lerp(L.blue > 0.5 ? GEL : FROST, 0.85 * L.etch)
        }
      }
      // plaque and calculus gather along the gum and between the teeth
      const edge = smooth(0.55, 0.08, upNow) * (0.6 + 0.4 * Math.abs(u))
      if (L.plaque > 0) c.lerp(PLAQUE, clamp(edge * L.plaque * (0.55 + 0.6 * grain)))
      if (L.calculus > 0 && s.n <= 4) {
        const crust = clamp(smooth(0.36, 0.1, upNow + 0.12 * grain) * L.calculus * smooth(-0.55, -0.2, y))
        c.lerp(TARTAR, crust * 0.85)
        x += cx * 0.035 * crust * (1 + grain)
        z += cz * 0.035 * crust * (1 + grain)
      }
      pos.setXYZ(i, x, y, z)
      color.setXYZ(i, c.r, c.g, c.b)
      i++
    }
  }
  pos.needsUpdate = true
  color.needsUpdate = true
  g.computeVertexNormals()
  // the seam: the first and the last column are the same points
  const nor = g.getAttribute('normal') as BufferAttribute
  for (let r = 0; r <= RINGS; r++) {
    const p = r * (SEGS + 1)
    const w = p + SEGS
    const n = new Vector3(nor.getX(p) + nor.getX(w), nor.getY(p) + nor.getY(w), nor.getZ(p) + nor.getZ(w)).normalize()
    nor.setXYZ(p, n.x, n.y, n.z)
    nor.setXYZ(w, n.x, n.y, n.z)
  }
  g.computeBoundingSphere()
}

function gridGeometry(rows: number, cols: number): BufferGeometry {
  const g = new BufferGeometry()
  const count = (rows + 1) * (cols + 1)
  g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(count * 3), 3))
  const index: number[] = []
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) {
      const a = r * (cols + 1) + k
      const b = a + cols + 1
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  g.setIndex(index)
  return g
}

const GUM_N = 300
const GUM_M = 34

/** The gum, the ridge and the inside of the lips and cheeks: one sheet swept along the arch. */
function shapeGum(g: BufferGeometry, curve: CatmullRomCurve3, total: number, slots: Slot[], L: MouthLook, target: Slot): void {
  const pos = g.getAttribute('position') as BufferAttribute
  const color = g.getAttribute('color') as BufferAttribute
  const pink = col('#d98a86')
  const deep = col('#b9505a')
  const red = col('#c22f3c')
  const wet = col('#a8454d')
  const c = new Color()
  // half the width of the tooth at each place, softened so that the gum has no steps between two teeth
  let widths = Array.from({ length: GUM_N + 1 }, (_, j) => {
    const s = (j / GUM_N) * total
    return slots.reduce((q, r) => (Math.abs(r.at - s) - r.a / 2 < Math.abs(q.at - s) - q.a / 2 ? r : q)).b / 2
  })
  for (let n = 0; n < 6; n++) widths = widths.map((w, j) => (widths[Math.max(0, j - 1)] + 2 * w + widths[Math.min(GUM_N, j + 1)]) / 4)
  let i = 0
  for (let j = 0; j <= GUM_N; j++) {
    const s = (j / GUM_N) * total
    const p = curve.getPointAt(j / GUM_N)
    const d = curve.getTangentAt(j / GUM_N)
    const out = new Vector3(-d.z, 0, d.x)
    // the nearest tooth and how far along it this is (0 its middle, 1 its edge)
    let near = slots[0]
    for (const q of slots) if (Math.abs(q.at - s) - q.a / 2 < Math.abs(near.at - s) - near.a / 2) near = q
    const f = Math.abs(near.at - s) / (near.a / 2)
    const beyond = smooth(1.05, 1.5, f)
    const gone = near.missing ? 1 : near === target ? L.out : 0
    const half = widths[j]
    // behind the last molar the ridge runs out into the cheek
    const tail = smooth(0, 0.75, Math.min(s, total - s))
    const papilla = smooth(0.45, 1, f)
    const swell = 0.07 * L.inflamed * (0.6 + 0.4 * papilla)
    const crest = (-0.02 + 0.2 * papilla * (1 - gone)) * (1 - beyond) + 0.12 * beyond - 0.24 * L.recession * (1 - 0.35 * papilla) + swell * 0.5
    const flat = gone * (1 - beyond)
    const hole = near === target && !near.missing ? L.out * (1 - 0.8 * L.clot) * (1 - smooth(0.62, 0.9, f)) : 0
    for (let k = 0; k <= GUM_M; k++) {
      const v = k / GUM_M
      // from the lip, down into the fold, up the outside of the gum, across under the tooth, and down the inside to the floor of the mouth
      let o: number
      let y: number
      const fat = half * (1 + 0.1 * L.inflamed) + 0.1 + swell
      if (v < 0.3) {
        const t = v / 0.3
        o = fat + 0.42 + 1.75 * (1 - t) ** 1.2
        y = -0.95 + 1.5 * (1 - t) ** 2.2
      } else if (v < 0.5) {
        const t = (v - 0.3) / 0.2
        o = fat + 0.42 - 0.42 * Math.sin(t * (Math.PI / 2)) - 0.06 * t
        y = -0.95 + (crest + 0.95) * Math.sin(t * (Math.PI / 2))
      } else if (v < 0.7) {
        const t = (v - 0.5) / 0.2
        o = (fat - 0.06) * (1 - 2 * t)
        const under = Math.sin(t * Math.PI)
        y = crest + under * (flat * 0.12 + 0.02 - 0.05 * (1 - flat)) - hole * 0.75 * under ** 0.6
      } else {
        const t = (v - 0.7) / 0.3
        o = -(fat - 0.06) - 0.5 * t ** 1.4
        y = crest - (crest + 1.15) * (1 - Math.cos(t * (Math.PI / 2)))
      }
      if (v >= 0.3 && tail < 1) {
        o *= 0.3 + 0.7 * tail
        y = -0.95 + (y + 0.95) * tail
      }
      const n = noise(p.x * 2 + o, y * 2, p.z * 2)
      const x = p.x + out.x * o
      const z = p.z + out.z * o
      const margin = smooth(0.36, 0.5, v) * smooth(0.84, 0.7, v)
      c.copy(v < 0.3 ? wet : pink).lerp(deep, 0.35 * smooth(0.5, 0.3, v) + 0.5 * smooth(0.75, 1, v))
      c.lerp(red, clamp(0.8 * L.inflamed * margin * (0.75 + 0.5 * n)))
      if (hole > 0 || (near === target && L.clot > 0 && gone)) {
        const deepIn = (1 - smooth(0.6, 0.95, f)) * smooth(0.52, 0.56, v) * smooth(0.68, 0.64, v)
        c.lerp(col('#5a0d14'), deepIn)
      }
      c.multiplyScalar(0.93 + 0.12 * n)
      if (y < -0.3) c.multiplyScalar(1 - 0.45 * smooth(-0.3, -1.1, y))
      pos.setXYZ(i, x, y + 0.012 * n, z)
      color.setXYZ(i, c.r, c.g, c.b)
      i++
    }
  }
  pos.needsUpdate = true
  color.needsUpdate = true
  g.computeVertexNormals()
  g.computeBoundingSphere()
}

export interface MouthPick {
  /** Sites still to do, with their progress 0..1. */
  sites: { site: Site; done: number }[]
}

export interface Mouth {
  scene: Scene
  camera: PerspectiveCamera
  setLook: (look: MouthLook) => void
  setTool: (tool: ToolId | null) => void
  /** Moves the instrument under the finger (−1..1 across the picture); says which sites are under it and whether it is far from all of them. */
  touch: (x: number, y: number, sites: readonly Site[]) => { on: Site | null; far: boolean }
  lift: () => void
  /** The rings that show where to work. */
  mark: (sites: { site: Site; done: number }[]) => void
  /** Where the camera looks: at these sites (or the whole tooth). `aside` shifts the picture to leave room for a panel on the right. */
  aim: (sites: readonly Site[], aside: number, aspect: number) => void
  working: (on: boolean) => void
  /** Where a site is on the picture (−1..1), for the tests. */
  onPicture: (site: Site) => { x: number; y: number }
  update: (dt: number, time: number) => void
  dispose: () => void
}

export interface MouthSetup {
  tooth: number
  missing: readonly number[]
  box: 'occlusal' | 'distal'
  look: MouthLook
  environment?: Texture | null
}

export function createMouth(setup: MouthSetup): Mouth {
  const upper = setup.tooth < 30
  const D = upper ? UPPER : LOWER
  const curve = new CatmullRomCurve3([...HALF.slice(1).reverse().map(([x, z]) => new Vector3(-x, 0, z)), ...HALF.map(([x, z]) => new Vector3(x, 0, z))], false, 'centripetal')
  curve.arcLengthDivisions = 600
  const total = curve.getLength()
  const slots: Slot[] = []
  for (const side of [-1, 1]) {
    let at = 0
    for (let n = 1; n <= 7; n++) {
      const a = D.w[n - 1]
      const mid = total / 2 + side * (at + a / 2)
      at += a
      const u = clamp(mid / total)
      const p = curve.getPointAt(u)
      const d = curve.getTangentAt(u).multiplyScalar(side)
      const out = new Vector3(-d.z * side, 0, d.x * side)
      const quadrant = upper ? (side < 0 ? 1 : 2) : side < 0 ? 4 : 3
      const fdi = quadrant * 10 + n
      const matrix = new Matrix4().makeBasis(d, new Vector3(0, 1, 0), out).setPosition(p)
      slots.push({ fdi, n, a: a * 1.0, b: D.b[n - 1], h: D.h[n - 1], at: mid, matrix, missing: setup.missing.includes(fdi) })
    }
  }
  slots.sort((a, b) => a.at - b.at)
  const target = slots.find((s) => s.fdi === setup.tooth) as Slot
  const index = slots.indexOf(target)

  const scene = new Scene()
  scene.background = new Color('#3a1216')
  scene.environment = setup.environment ?? null
  scene.environmentIntensity = 0.55
  const root = new Group()
  if (upper) root.scale.y = -1
  scene.add(root)
  const trash: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T): T => {
    trash.push(x)
    return x
  }

  const enamel = keep(new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.12, side: DoubleSide }))
  const flesh = keep(new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, clearcoat: 0.55, clearcoatRoughness: 0.28, side: DoubleSide }))
  const teeth = slots.map((s) => {
    const g = keep(gridGeometry(RINGS, SEGS))
    const m = new Mesh(g, enamel)
    m.matrixAutoUpdate = false
    m.matrix.copy(s.matrix)
    m.visible = !s.missing
    m.castShadow = true
    m.receiveShadow = true
    root.add(m)
    return m
  })
  const own = teeth[index]
  const gumG = keep(gridGeometry(GUM_N, GUM_M))
  const gum = new Mesh(gumG, flesh)
  gum.receiveShadow = true
  root.add(gum)

  // the tongue (or the palate, for the upper arch) fills the middle
  const tongueG = keep(new SphereGeometry(1, 48, 32))
  {
    const p = tongueG.getAttribute('position') as BufferAttribute
    const c = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const y = p.getY(i)
      const z = p.getZ(i)
      const n = noise(x * 6, y * 6, z * 6)
      p.setXYZ(i, x * 1.72, y * 0.92 - 0.16 * Math.exp(-((x * 5) ** 2)) * Math.max(0, y) + 0.012 * n, z * 3.1)
      const k = new Color(upper ? '#d99a92' : '#c96a6c').multiplyScalar(0.86 + 0.16 * n + 0.1 * y)
      c.set([k.r, k.g, k.b], i * 3)
    }
    tongueG.setAttribute('color', new BufferAttribute(c, 3))
    tongueG.computeVertexNormals()
  }
  const tongue = new Mesh(tongueG, flesh)
  tongue.position.set(0, upper ? -1.05 : -0.62, -4.1)
  tongue.receiveShadow = true
  root.add(tongue)
  const throat = new Mesh(keep(new SphereGeometry(9, 32, 20)), keep(new MeshStandardMaterial({ color: '#4a171b', roughness: 0.8, side: BackSide })))
  throat.position.set(0, -1.5, -5)
  root.add(throat)

  // ---- things placed in the mouth ----
  const T = new Group()
  T.matrixAutoUpdate = false
  T.matrix.copy(target.matrix)
  root.add(T)
  const { a, b, h } = target
  const rim = (th: number, k: number, y: number) => {
    const e = target.n <= 3 ? 2.3 : 3
    const f = (Math.abs(Math.cos(th)) ** e + Math.abs(Math.sin(th)) ** e) ** (-1 / e)
    return new Vector3((Math.cos(th) * f * a * k) / 2, y, (Math.sin(th) * f * b * k) / 2)
  }

  // the rubber dam: a sheet that comes down round the one tooth and rests on its neighbours
  const damG = keep(gridGeometry(26, 72))
  {
    const p = damG.getAttribute('position') as BufferAttribute
    const c = damG.getAttribute('color') as BufferAttribute
    const tint = new Color('#3d8f92')
    let i = 0
    for (let r = 0; r <= 26; r++) {
      const t = r / 26
      for (let k = 0; k <= 72; k++) {
        const th = (k / 72) * Math.PI * 2
        const inner = rim(th, 0.96, 0.05)
        const far = 9
        const x = inner.x + Math.cos(th) * far * t * t
        const z = inner.z + Math.sin(th) * far * t * t
        const y = 0.05 + (h * 0.8) * smooth(0.05, 0.42, t) + 0.03 * Math.sin(th * 5 + t * 6) * t - 0.7 * smooth(0.4, 1, t)
        // a front tooth is seen from the front: the sheet hangs behind it and covers the gum and the lip
        if (target.n <= 3) {
          const far = 6 * t * t
          p.setXYZ(i, inner.x + Math.cos(th) * far, inner.y - Math.sin(th) * far, inner.z + (Math.sin(th) > 0 ? 0.45 : -0.05) * smooth(0, 0.25, t) + 0.05 * Math.sin(th * 4 + t * 7) * t)
        } else p.setXYZ(i, x, y, z)
        c.setXYZ(i++, tint.r, tint.g, tint.b)
      }
    }
    damG.computeVertexNormals()
  }
  const dam = new Mesh(damG, keep(new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide })))
  dam.receiveShadow = true
  T.add(dam)
  const steel = keep(new MeshStandardMaterial({ color: '#cfd4d8', metalness: 0.95, roughness: 0.22, side: DoubleSide }))
  const clampBow = new Group()
  if (target.n > 3) {
    const bow = new Mesh(keep(new TorusGeometry(b * 0.62, 0.045, 10, 28, Math.PI)), steel)
    bow.rotation.set(0, Math.PI / 2, 0)
    bow.position.set(a * 0.62, 0.32, 0)
    clampBow.add(bow)
    for (const s of [-1, 1]) {
      const wing = new Mesh(keep(new BoxGeometry(a * 0.95, 0.04, 0.2)), steel)
      wing.position.set(a * 0.08, 0.3, s * (b * 0.5 + 0.1))
      clampBow.add(wing)
    }
  }
  T.add(clampBow)

  // the matrix band and its wedge at the far side
  const matrixBand = new Group()
  const bandG = keep(gridGeometry(6, 24))
  {
    const p = bandG.getAttribute('position') as BufferAttribute
    let i = 0
    for (let r = 0; r <= 6; r++) for (let k = 0; k <= 24; k++) {
      const v = rim(-1.15 + (2.3 * k) / 24, 1.03, 0)
      p.setXYZ(i++, v.x + 0.02, 0.02 + (h * 1.02 * r) / 6, v.z)
    }
    bandG.deleteAttribute('color')
    bandG.computeVertexNormals()
  }
  matrixBand.add(new Mesh(bandG, steel))
  const wedge = new Mesh(keep(new CylinderGeometry(0.1, 0.02, b * 1.5, 3)), keep(new MeshStandardMaterial({ color: '#f08a24', roughness: 0.5 })))
  wedge.rotation.set(Math.PI / 2, 0, 0)
  wedge.position.set(a * 0.56, 0.12, 0.12)
  matrixBand.add(wedge)
  T.add(matrixBand)

  const loop = new CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => rim((i / 24) * Math.PI * 2, 1.0, 0.06)), true)
  const cord = new Mesh(keep(new TubeGeometry(loop, 80, 0.045, 8, true)), keep(new MeshStandardMaterial({ color: '#25365e', roughness: 0.9 })))
  T.add(cord)
  const stitches = new Group()
  const thread = keep(new MeshStandardMaterial({ color: '#1b1e2a', roughness: 0.6 }))
  for (const x of [-0.3, 0, 0.3]) for (const s of [-1, 1]) {
    const q = new Mesh(keep(new CapsuleGeometry(0.018, b * 0.75, 4, 8)), thread)
    q.position.set(x * a, 0.17, 0)
    q.rotation.set(Math.PI / 2, 0, s * 0.35)
    stitches.add(q)
  }
  T.add(stitches)

  // ---- light and camera ----
  scene.add(new AmbientLight('#ffe9e2', 0.35))
  const lamp = new SpotLight('#fff6ea', 210, 40, 0.42, 0.55, 2)
  scene.add(lamp, lamp.target)
  const side = new DirectionalLight('#d9e6ff', 0.5)
  side.position.set(-6, 5, 6)
  scene.add(side)
  const camera = new PerspectiveCamera(30, 2, 0.5, 60)
  const centre = new Vector3(0, h * 0.5, 0).applyMatrix4(target.matrix)
  const lookNow = centre.clone()
  const lookGoal = centre.clone()
  let shift = 0
  let shiftGoal = 0
  const outward = new Vector3(0, 0, 1).transformDirection(target.matrix)
  const front = target.n <= 3
  // front teeth are looked at from the front; back teeth from above, over the middle of the mouth
  const from = front ? new Vector3(outward.x * 0.3, 0.42, 1) : new Vector3(-outward.x * 0.55, 1.35, 0.72)
  from.normalize()

  // ---- working points ----
  const at = (s: Slot, x: number, y: number, z: number) => new Vector3((x * s.a) / 2, y * s.h, (z * s.b) / 2).applyMatrix4(s.matrix)
  const towards = (step: number) => {
    // the neighbour on the near (−1) or far (+1) side of the arch, seen from the tooth
    const dir = target.fdi % 100 >= 0 && target.at < total / 2 ? -1 : 1
    return slots[clamp(index + step * dir, 0, slots.length - 1)]
  }
  const SITES: Record<Site, () => Vector3> = {
    occlusal: () => at(target, 0, front ? 0.98 : 0.95, 0),
    mesial: () => at(target, -0.5, 0.92, 0.05),
    distal: () => at(target, 0.62, 0.86, 0.05),
    buccal: () => at(target, 0, 0.55, 1),
    lingual: () => at(target, 0, 0.6, -1),
    gumBuccal: () => at(target, 0, 0.02, 1.2),
    gumLingual: () => at(target, 0, 0.02, -1.2),
    gumMesial: () => at(target, -1.02, 0.12, 0.75),
    gumDistal: () => at(target, 1.02, 0.12, 0.75),
    injection: () => at(slots[target.at < total / 2 ? 0 : slots.length - 1], 1.75, 0.9, -0.7),
    edge: () => at(target, 0.45, 0.68, 0.4),
    nextMesial: () => at(towards(-1), 0, 0.4, 1),
    nextDistal: () => at(towards(1), 0, 0.4, 1),
  }
  const place = (s: Site) => {
    const v = SITES[s]()
    if (upper) v.y *= -1
    return v
  }

  const ringBase = keep(new RingGeometry(0.2, 0.235, 40))
  const rings = new Map<Site, { group: Group; arc: Mesh; geo: RingGeometry }>()
  const ringMat = keep(new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthTest: false }))
  const arcMat = keep(new MeshBasicMaterial({ color: '#33e08a', transparent: true, opacity: 0.95, depthTest: false }))

  // ---- the instrument ----
  const toolHolder = new Group()
  scene.add(toolHolder)
  let toolId: ToolId | null = null
  let tool: Object3D | null = null
  const toolAt = new Vector3()
  const toolGoal = new Vector3()
  let touching = false
  let busy = false
  const ray = new Raycaster()
  const ndc = new Vector2()

  // the water of the handpiece and the scaler
  const sprayG = keep(new BufferGeometry())
  const sprayP = new Float32Array(90 * 3)
  sprayG.setAttribute('position', new BufferAttribute(sprayP, 3))
  const spray = new Points(sprayG, keep(new PointsMaterial({ color: '#eaf6ff', size: 0.045, transparent: true, opacity: 0.65, depthWrite: false })))
  spray.frustumCulled = false
  spray.visible = false
  scene.add(spray)

  let shown: MouthLook = { ...setup.look }
  const apply = (L: MouthLook, all: boolean) => {
    slots.forEach((s, i) => {
      if (s.missing || (!all && i !== index)) return
      shapeTooth(teeth[i].geometry, s, L, i === index, setup.box)
    })
    if (all) shapeGum(gumG, curve, total, slots, L, target)
    dam.visible = clampBow.visible = L.dam > 0.02
    // the sheet covers the rest of the teeth
    teeth.forEach((m, i) => i !== index && (m.visible = !slots[i].missing && L.dam < 0.5))
    gum.visible = tongue.visible = L.dam < 0.5
    dam.position.set(0, (front ? 0 : 1 - L.dam) * 1.2, (front ? 1 - L.dam : 0) * 1.5)
    matrixBand.visible = L.matrix > 0.02
    matrixBand.position.y = (1 - L.matrix) * 0.9
    cord.visible = L.cord > 0.02
    ;(cord.geometry as TubeGeometry).setDrawRange(0, Math.floor(L.cord * 80) * 8 * 6)
    stitches.visible = L.stitches > 0.05
    stitches.children.forEach((q, i) => (q.visible = L.stitches > i / 6))
    // loosened, then lifted out
    const wag = L.loose * (1 - L.out)
    own.matrix.copy(target.matrix).multiply(new Matrix4().makeRotationX(0.07 * wag)).multiply(new Matrix4().makeTranslation(0, 2.2 * L.out ** 1.5, 0))
    own.matrixWorldNeedsUpdate = true
    own.visible = !target.missing && L.out < 0.98
  }
  apply(shown, true)

  const AROUND: (keyof MouthLook)[] = ['inflamed', 'plaque', 'calculus', 'recession', 'out', 'clot']
  return {
    scene,
    camera,
    setLook: (L) => {
      const keys = Object.keys(L) as (keyof MouthLook)[]
      const moved = Math.max(...keys.map((k) => Math.abs(L[k] - shown[k])))
      if (moved < 0.015 && !keys.some((k) => L[k] !== shown[k] && (L[k] === 0 || L[k] === 1))) return
      if (moved === 0) return
      const all = AROUND.some((k) => L[k] !== shown[k])
      shown = { ...L }
      apply(shown, all)
    },
    setTool: (id) => {
      if (id === toolId) return
      toolId = id
      if (tool) toolHolder.remove(tool)
      tool = id ? buildTool(id, keep) : null
      if (tool) toolHolder.add(tool)
      toolGoal.copy(place('occlusal')).add(new Vector3(0.9, 1.2, 1.2))
      toolAt.copy(toolGoal)
    },
    touch: (x, y, sites) => {
      touching = true
      ndc.set(x, y)
      ray.setFromCamera(ndc, camera)
      const solid: Object3D[] = [gum, tongue, ...teeth.filter((t) => t.visible), ...(dam.visible ? [dam] : [])]
      const hit = ray.intersectObjects(solid, false)[0]
      const p = hit ? hit.point : ray.ray.at(from.length() * 8, new Vector3())
      let best: Site | null = null
      let bestD = Infinity
      const q = new Vector3()
      for (const s of sites) {
        // on the picture: how far the finger is from the ring, in cm at the tooth
        q.copy(place(s)).project(camera)
        const scale = Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(place(s))
        const d = Math.hypot((q.x - x) * scale * camera.aspect, (q.y - y) * scale)
        if (d < bestD) {
          bestD = d
          best = s
        }
      }
      const on = best && bestD < 0.42 ? best : null
      toolGoal.copy(p)
      if (on) toolGoal.lerp(place(on), 0.35)
      return { on, far: bestD > 0.85 }
    },
    lift: () => {
      touching = false
      toolGoal.copy(place('occlusal')).add(new Vector3(0.7, upper ? -0.2 : 0.95, 1.0))
    },
    mark: (sites) => {
      const want = new Set(sites.map((s) => s.site))
      for (const [k, r] of rings) if (!want.has(k)) {
        scene.remove(r.group)
        r.geo.dispose()
        rings.delete(k)
      }
      for (const s of sites) {
        let r = rings.get(s.site)
        if (!r) {
          const group = new Group()
          const geo = new RingGeometry(0.19, 0.26, 48, 1, Math.PI / 2, -Math.PI * 2)
          const base = new Mesh(ringBase, ringMat)
          const arc = new Mesh(geo, arcMat)
          arcMat.side = DoubleSide
          base.renderOrder = 20
          arc.renderOrder = 21
          group.add(base, arc)
          scene.add(group)
          r = { group, arc, geo }
          rings.set(s.site, r)
        }
        r.group.position.copy(place(s.site))
        r.group.visible = s.done < 1
        r.geo.setDrawRange(0, Math.floor(clamp(s.done) * 48) * 6)
      }
    },
    aim: (sites, aside, aspect) => {
      camera.aspect = aspect
      lookGoal.copy(centre)
      if (upper) lookGoal.y = -centre.y
      if (sites.length) {
        const mid = new Vector3()
        sites.forEach((s) => mid.add(place(s)))
        lookGoal.lerp(mid.divideScalar(sites.length), sites.includes('injection') ? 0.75 : 0.45)
      }
      shiftGoal = aside
    },
    onPicture: (s) => {
      const v = place(s).project(camera)
      return { x: v.x, y: v.y }
    },
    working: (on) => {
      busy = on
    },
    update: (dt, time) => {
      const k = 1 - Math.exp(-4 * dt)
      lookNow.lerp(lookGoal, k)
      shift += (shiftGoal - shift) * k
      const dist = front ? 9.5 : 8.4
      const dir = from.clone()
      if (upper) dir.y *= -0.8
      camera.position.copy(lookNow).addScaledVector(dir, dist)
      camera.lookAt(lookNow)
      // the panel covers the right side: the tooth moves to the middle of what is left
      camera.setViewOffset(1000 * camera.aspect, 1000, shift * 1000 * camera.aspect, 0, 1000 * camera.aspect, 1000)
      camera.updateMatrixWorld()
      lamp.position.copy(lookNow).add(new Vector3(dir.x * 4 + 2.5, dir.y * 9 + (upper ? 1 : 2), dir.z * 7 + 1))
      lamp.target.position.copy(lookNow)
      for (const r of rings.values()) {
        r.group.quaternion.copy(camera.quaternion)
        r.group.scale.setScalar(1 + 0.08 * Math.sin(time * 5))
      }
      if (!touching && !tool) return
      toolAt.lerp(toolGoal, 1 - Math.exp(-18 * dt))
      toolHolder.position.copy(toolAt)
      const spin = busy && (toolId === 'highSpeed' || toolId === 'slowSpeed' || toolId === 'crownBur' || toolId === 'scaler' || toolId === 'polisher' || toolId === 'prophy')
      if (spin) toolHolder.position.add(new Vector3(Math.sin(time * 90) * 0.008, Math.sin(time * 77) * 0.006, 0))
      tool?.traverse((o) => {
        if (o.name === 'spin' && spin) o.rotation.y += dt * 60
        if (o.name === 'glow') o.visible = busy
      })
      // the handle leans towards the hand that holds it, at the lower right
      toolHolder.rotation.set(upper ? 0.5 : 0.62, 0, upper ? -2.2 : -0.62)
      const wet = spin && toolId !== 'prophy' && toolId !== 'polisher' && toolId !== 'slowSpeed'
      spray.visible = wet
      if (wet) {
        for (let i = 0; i < 90; i++) {
          const life = (time * 3 + i / 90) % 1
          const an = i * 2.4
          sprayP[i * 3] = toolAt.x + Math.cos(an) * life * 0.5
          sprayP[i * 3 + 1] = toolAt.y + 0.1 + (upper ? -1 : 1) * (0.5 * life - 0.9 * life * life)
          sprayP[i * 3 + 2] = toolAt.z + Math.sin(an) * life * 0.5
        }
        ;(sprayG.getAttribute('position') as BufferAttribute).needsUpdate = true
      }
    },
    dispose: () => {
      rings.forEach((r) => r.geo.dispose())
      trash.forEach((t) => t.dispose())
    },
  }
}
