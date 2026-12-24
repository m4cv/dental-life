// Palms, bushes and hedges: leaves are drawn once on a small canvas and cut out of flat cards, bent and arranged like the
// real thing. Three.js only; everything goes into the same merged batches as the rest of the world.
import { BufferAttribute, BufferGeometry, DoubleSide, MeshStandardMaterial, type CanvasTexture } from 'three'
import type { Batch } from '../home/sceneBuilder.ts'
import { finish, make, mottle, rng } from '../street/streetTextures.ts'
import { surfaced } from './surface.ts'

export interface PlantMaterials {
  frond: MeshStandardMaterial
  leaf: MeshStandardMaterial
  hedge: MeshStandardMaterial
  bark: MeshStandardMaterial
  dates: MeshStandardMaterial
}

/** One palm frond, root at the bottom, tip at the top: a mid-rib with narrow leaflets on both sides. */
function frondTexture(): CanvasTexture {
  const [c, g] = make(128, 256)
  g.clearRect(0, 0, 128, 256)
  const r = rng(301)
  for (let i = 0; i < 74; i++) {
    const t = i / 74
    const y = 250 - t * 238
    const len = 58 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) ** 0.7 + 4
    for (const s of [-1, 1]) {
      const v = r()
      g.strokeStyle = v < 0.33 ? '#5f7d3c' : v < 0.66 ? '#4d6d33' : '#76904a'
      g.lineWidth = 2.5 - t * 0.9
      g.beginPath()
      g.moveTo(64, y)
      g.quadraticCurveTo(64 + s * len * 0.55, y - 9 - r() * 4, 64 + s * len, y - 20 - r() * 12)
      g.stroke()
    }
  }
  g.strokeStyle = '#a3a266'
  g.lineWidth = 3.4
  g.beginPath()
  g.moveTo(64, 256)
  g.lineTo(64, 14)
  g.stroke()
  return finish(c)
}

/** A handful of leaves on twigs. */
function leafTexture(): CanvasTexture {
  const [c, g] = make(128, 128)
  g.clearRect(0, 0, 128, 128)
  const r = rng(411)
  for (let i = 0; i < 120; i++) {
    const a = r() * Math.PI * 2
    const d = Math.sqrt(r()) * 52
    const x = 64 + Math.cos(a) * d
    const y = 64 + Math.sin(a) * d
    const v = r()
    g.save()
    g.translate(x, y)
    g.rotate(r() * Math.PI * 2)
    g.fillStyle = v < 0.25 ? '#3f5f2b' : v < 0.6 ? '#527a35' : v < 0.88 ? '#668f42' : '#83a856'
    g.beginPath()
    g.moveTo(0, -9)
    g.quadraticCurveTo(5.2, 0, 0, 9)
    g.quadraticCurveTo(-5.2, 0, 0, -9)
    g.fill()
    g.strokeStyle = 'rgba(220,235,170,0.35)'
    g.lineWidth = 0.7
    g.beginPath()
    g.moveTo(0, -8)
    g.lineTo(0, 8)
    g.stroke()
    g.restore()
  }
  return finish(c)
}

/** The dense face of a clipped hedge (one tile is about 1 m). */
function hedgeTexture(): CanvasTexture {
  const [c, g] = make(128, 128)
  g.fillStyle = '#2c4420'
  g.fillRect(0, 0, 128, 128)
  const r = rng(523)
  for (let i = 0; i < 1500; i++) {
    const x = r() * 128
    const y = r() * 128
    const v = r() * (0.4 + (0.6 * i) / 1500)
    g.fillStyle = v < 0.25 ? '#36562a' : v < 0.5 ? '#476c33' : v < 0.75 ? '#5b833f' : '#749a4e'
    const a = r() * Math.PI
    for (const ox of [-128, 0, 128]) {
      for (const oy of [-128, 0, 128]) {
        if (Math.abs(x + ox - 64) > 70 || Math.abs(y + oy - 64) > 70) continue
        g.beginPath()
        g.ellipse(x + ox, y + oy, 3.1, 1.6, a, 0, Math.PI * 2)
        g.fill()
      }
    }
  }
  return finish(c)
}

/** A date palm's trunk: rows of cut leaf stumps (one tile is about 0.8 m round and high). */
function barkTexture(): CanvasTexture {
  const [c, g] = make(128, 128)
  g.fillStyle = '#6d5740'
  g.fillRect(0, 0, 128, 128)
  for (let row = 0; row < 8; row++) {
    for (let i = -1; i < 5; i++) {
      const x = i * 32 + (row % 2) * 16
      const y = row * 16
      g.fillStyle = ['#8d7457', '#80684c', '#97805f'][(i + row + 6) % 3]
      g.beginPath()
      g.moveTo(x + 2, y + 15)
      g.lineTo(x + 7, y + 3)
      g.lineTo(x + 25, y + 3)
      g.lineTo(x + 30, y + 15)
      g.closePath()
      g.fill()
      g.fillStyle = 'rgba(40,28,16,0.45)'
      g.fillRect(x + 2, y + 13, 28, 2.4)
    }
  }
  mottle(g, 128, 128, 91, 0.12)
  return finish(c)
}

export function plantMaterials(): PlantMaterials {
  const card = (map: CanvasTexture) => new MeshStandardMaterial({ map, alphaTest: 0.42, side: DoubleSide, roughness: 0.72 })
  return {
    frond: card(frondTexture()),
    leaf: card(leafTexture()),
    hedge: surfaced(hedgeTexture(), { depth: 1.6, roughness: 0.85, glass: 0.85 }),
    bark: surfaced(barkTexture(), { depth: 1.5, roughness: 0.95, glass: 0.95 }),
    dates: new MeshStandardMaterial({ color: '#b8662a', roughness: 0.6 }),
  }
}

/** Raw triangles → geometry. */
function geometry(p: number[], n: number[], uv: number[]): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  return g
}

/** One frond, growing from the origin along +z and up, bending down under its own weight. */
function frond(len: number, width: number, rise: number, droop: number): BufferGeometry {
  const seg = 6
  const spine: Array<{ y: number; z: number; a: number }> = []
  let y = 0
  let z = 0
  for (let i = 0; i <= seg; i++) {
    const a = rise - droop * (i / seg) ** 1.4
    spine.push({ y, z, a })
    y += Math.sin(a) * (len / seg)
    z += Math.cos(a) * (len / seg)
  }
  const p: number[] = []
  const n: number[] = []
  const uv: number[] = []
  const point = (i: number, s: number): [number[], number[], number[]] => {
    const q = spine[i]
    // the two halves hang a little below the mid-rib
    const w = (width / 2) * s
    const sag = Math.abs(s) * width * 0.2
    return [[w, q.y - sag * Math.cos(q.a), q.z + sag * Math.sin(q.a)], [s * 0.35, 0.9, -Math.sin(q.a) * 0.4], [0.5 + s * 0.5, i / seg]]
  }
  for (let i = 0; i < seg; i++) {
    for (const [s0, s1] of [[-1, 0], [0, 1]]) {
      const [a, b, c, d] = [point(i, s0), point(i, s1), point(i + 1, s1), point(i + 1, s0)]
      for (const v of [a, b, c, a, c, d]) {
        p.push(...v[0])
        n.push(...v[1])
        uv.push(...v[2])
      }
    }
  }
  return geometry(p, n, uv)
}

/** A date palm standing at (x, y0, z), `h` metres high including the crown's middle. */
export function datePalm(b: Batch, m: PlantMaterials, x: number, y0: number, z: number, h: number, big = false): void {
  const r = rng(Math.round(Math.abs(x * 37 + z * 91)) + 7)
  const trunk = h * 0.86
  const r0 = big ? 0.3 : 0.2
  const rows = Math.max(2, Math.round(trunk / 0.9))
  b.tiled(m.bark, r0 * 0.74, r0, trunk, [x, y0 + trunk / 2, z], 12, [2, rows])
  b.sphere(m.bark, r0 * 1.05, [x, y0 + trunk - 0.05, z], 10, [1, 1.25, 1])
  const L = big ? 3.4 : 2.7
  const count = big ? 30 : 24
  for (let i = 0; i < count; i++) {
    const tier = i / count
    // young fronds stand up in the middle, old ones hang round the outside
    const rise = 1.25 - tier * 1.35 + (r() - 0.5) * 0.18
    const yaw = i * 2.39996 + r() * 0.25
    b.add(m.frond, frond(L * (0.82 + r() * 0.3), L * 0.3, rise, 1.15 + tier * 0.55), [x + Math.sin(yaw) * 0.08, y0 + trunk + 0.05, z + Math.cos(yaw) * 0.08], [0, yaw, (r() - 0.5) * 0.3])
  }
  for (let i = 0; i < (big ? 5 : 3); i++) {
    const a = i * 1.9 + r()
    const d = r0 + 0.16
    b.sphere(m.dates, big ? 0.17 : 0.12, [x + Math.sin(a) * d, y0 + trunk - 0.38, z + Math.cos(a) * d], 7, [0.8, 1.5, 0.8])
  }
}

/** A rounded mass of leaves: cards facing every way over an ellipsoid, shaded as one round body. */
export function foliage(b: Batch, m: PlantMaterials, x: number, y: number, z: number, radius: [number, number, number], cards: number, size: number): void {
  const r = rng(Math.round(Math.abs(x * 53 + z * 17 + y * 5)) + 3)
  const p: number[] = []
  const n: number[] = []
  const uv: number[] = []
  for (let i = 0; i < cards; i++) {
    const v = 1 - (2 * (i + 0.5)) / cards
    const a = i * 2.39996
    const s = Math.sqrt(1 - v * v)
    const d = [Math.cos(a) * s, v, Math.sin(a) * s]
    const k = 0.72 + r() * 0.3
    const c = [d[0] * radius[0] * k, d[1] * radius[1] * k, d[2] * radius[2] * k]
    // two directions across the card, tilted at random from the surface
    const t = [d[2] + (r() - 0.5) * 0.9, (r() - 0.5) * 1.2, -d[0] + (r() - 0.5) * 0.9]
    const tl = Math.hypot(t[0], t[1], t[2]) || 1
    const u = t.map((q) => q / tl)
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]
    const wl = Math.hypot(w[0], w[1], w[2]) || 1
    const h = (size / 2) * (0.8 + r() * 0.5)
    const corner = (su: number, sw: number) => [0, 1, 2].map((q) => c[q] + u[q] * h * su + (w[q] / wl) * h * sw)
    const q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
    const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]
    for (const j of [0, 1, 2, 0, 2, 3]) {
      p.push(...q[j])
      n.push(d[0], d[1] * 0.8 + 0.25, d[2])
      uv.push(...uvs[j])
    }
  }
  b.add(m.leaf, geometry(p, n, uv), [x, y, z])
}

/** A clipped hedge: a leafy box with loose leaves along its top. */
export function hedgeRow(b: Batch, m: PlantMaterials, x0: number, x1: number, z0: number, z1: number, y0: number, h: number): void {
  const w = x1 - x0
  const d = z1 - z0
  b.facadeBox(m.hedge, [w, h, d], [(x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2], 0.9, 0.9)
  b.plane(m.hedge, w, d, [(x0 + x1) / 2, y0 + h + 0.004, (z0 + z1) / 2], [-Math.PI / 2, 0, 0], [Math.max(1, w / 0.9), Math.max(1, d / 0.9)])
  const r = rng(Math.round(Math.abs(x0 * 13 + z0 * 29)) + 1)
  const count = Math.round((w * d) / 0.12)
  const p: number[] = []
  const n: number[] = []
  const uv: number[] = []
  for (let i = 0; i < count; i++) {
    const cx = x0 + r() * w
    const cz = z0 + r() * d
    const a = r() * Math.PI
    const s = 0.13 + r() * 0.08
    const c = Math.cos(a) * s
    const e = Math.sin(a) * s
    const y = y0 + h - 0.06
    const q = [[cx - c, y, cz - e], [cx + c, y, cz + e], [cx + c, y + s * 1.05, cz + e], [cx - c, y + s * 1.05, cz - e]]
    const uvs = [[0.1, 0.2], [0.9, 0.2], [0.9, 0.95], [0.1, 0.95]]
    for (const j of [0, 1, 2, 0, 2, 3]) {
      p.push(...q[j])
      n.push(0, 1, 0)
      uv.push(...uvs[j])
    }
  }
  if (count > 0) b.add(m.leaf, geometry(p, n, uv), [0, 0, 0], [0, 0, 0], false)
}
