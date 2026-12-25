// The cars that stand in front of the shops: three simple bodies, drawn as instances (one draw per kind and stretch of road).
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Shape } from 'three'
import { PARKED, PARKED_SIZE, type Parked, type ParkedKind } from './routeLayout.ts'

const PAINT = ['#f1f0ec', '#f1f0ec', '#e6e4dd', '#c9ccce', '#b9b6ac', '#8b2a26', '#2c3e58', '#d8c9a4', '#3b3e42', '#f1f0ec', '#59636b', '#7d8f6a']

type P = [number, number]
/** Side outlines (metres along the car, height): the painted body, and the glasshouse. */
const LINES: Record<ParkedKind, { body: P[]; glass: P[]; roof: P[]; wheel: number; axles: [number, number] }> = {
  sedan: {
    body: [[-2.22, 0.3], [2.18, 0.28], [2.24, 0.55], [2.1, 0.74], [1.05, 0.9], [-1.55, 0.95], [-2.2, 0.88]],
    glass: [[1.02, 0.88], [0.38, 1.34], [-0.95, 1.36], [-1.62, 0.93]],
    roof: [[0.42, 1.33], [0.3, 1.4], [-0.86, 1.42], [-1.0, 1.35]],
    wheel: 0.31, axles: [1.36, -1.32],
  },
  suv: {
    body: [[-2.36, 0.4], [2.3, 0.38], [2.38, 0.7], [2.26, 0.98], [1.12, 1.1], [-2.3, 1.14], [-2.38, 0.95]],
    glass: [[1.08, 1.08], [0.52, 1.64], [-2.05, 1.66], [-2.28, 1.12]],
    roof: [[0.56, 1.63], [0.42, 1.72], [-1.98, 1.75], [-2.08, 1.65]],
    wheel: 0.38, axles: [1.45, -1.4],
  },
  bus: {
    body: [[-2.42, 0.34], [2.38, 0.34], [2.44, 0.8], [2.2, 1.12], [-2.42, 1.14]],
    glass: [[2.18, 1.1], [1.62, 1.76], [-2.34, 1.78], [-2.4, 1.12]],
    roof: [[1.66, 1.75], [1.5, 1.95], [-2.3, 1.97], [-2.38, 1.77]],
    wheel: 0.32, axles: [1.55, -1.5],
  },
}

function outline(pts: P[], half: number, bevel: number): BufferGeometry {
  const s = new Shape()
  pts.forEach(([a, h], i) => (i ? s.lineTo(a, h) : s.moveTo(a, h)))
  s.closePath()
  const g = new ExtrudeGeometry(s, { depth: (half - bevel) * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.6, bevelSegments: 1, steps: 1 })
  g.translate(0, 0, -(half - bevel))
  g.rotateY(-Math.PI / 2)
  return g
}

/** One car as a single mesh: everything but the paint is dark already, so the colour of the instance only shows on the body. */
export function carShape(kind: ParkedKind): BufferGeometry {
  const l = LINES[kind]
  const { hw } = PARKED_SIZE[kind]
  const parts: [BufferGeometry, [number, number, number]][] = [
    [outline(l.body, hw, 0.09), [1, 1, 1]],
    [outline(l.glass, hw - 0.13, 0.05), [0.035, 0.05, 0.065]],
    [outline(l.roof, hw - 0.16, 0.05), [1, 1, 1]],
  ]
  const box = (z: number, y: number, x: number, w: number, h: number, d: number, c: [number, number, number]) => {
    const g = outline([[z - d / 2, y - h / 2], [z + d / 2, y - h / 2], [z + d / 2, y + h / 2], [z - d / 2, y + h / 2]], w / 2, 0.01)
    g.translate(x, 0, 0)
    parts.push([g, c])
  }
  const front = l.body[2][0]
  const back = l.body[l.body.length - 1][0]
  for (const s of [-1, 1]) {
    for (const a of l.axles) {
      const t = new CylinderGeometry(l.wheel, l.wheel, 0.2, 14)
      t.rotateZ(Math.PI / 2)
      t.translate(s * (hw - 0.08), l.wheel, a)
      parts.push([t, [0.03, 0.03, 0.03]])
      const rim = new CylinderGeometry(l.wheel * 0.58, l.wheel * 0.58, 0.02, 10)
      rim.rotateZ(Math.PI / 2)
      rim.translate(s * (hw + 0.03), l.wheel, a)
      parts.push([rim, [0.5, 0.5, 0.52]])
    }
    box(front - 0.02, l.body[2][1] + 0.1, s * (hw - 0.3), 0.34, 0.13, 0.12, [0.95, 0.93, 0.85])
    box(back + 0.02, l.body[l.body.length - 1][1] - 0.14, s * (hw - 0.22), 0.24, 0.16, 0.1, [0.45, 0.02, 0.02])
  }
  box(front - 0.01, 0.42, 0, 1.1, 0.16, 0.1, [0.04, 0.04, 0.045])
  // the blue line round the white minibuses of Aden
  if (kind === 'bus') box(0, 0.92, 0, hw * 2 + 0.03, 0.12, 4.3, [0.05, 0.16, 0.5])
  const pos: number[] = []
  const nor: number[] = []
  const col: number[] = []
  for (const [g0, c] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0
    const p = g.getAttribute('position')
    const n = g.getAttribute('normal')
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      nor.push(n.getX(i), n.getY(i), n.getZ(i))
      col.push(...c)
    }
    g0.dispose()
  }
  const out = new BufferGeometry()
  out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  out.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  out.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  return out
}

export function buildParked(y: number): { group: Group; dispose: () => void } {
  const group = new Group()
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.12 })
  const shapes = { sedan: carShape('sedan'), suv: carShape('suv'), bus: carShape('bus') }
  const sets = new Map<string, Parked[]>()
  for (const p of PARKED) {
    const key = `${p.kind}|${Math.floor(p.x / 110)}|${Math.floor(p.z / 110)}`
    sets.set(key, [...(sets.get(key) ?? []), p])
  }
  const m = new Matrix4()
  const c = new Color()
  for (const list of sets.values()) {
    const kind = list[0].kind
    const mesh = new InstancedMesh(shapes[kind], mat, list.length)
    list.forEach((p, i) => {
      m.makeRotationY(p.heading)
      m.setPosition(p.x, y, p.z)
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, c.set(kind === 'bus' ? PAINT[0] : PAINT[p.color]))
    })
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    group.add(mesh)
  }
  return {
    group,
    dispose: () => {
      group.children.forEach((o) => (o as InstancedMesh).dispose())
      Object.values(shapes).forEach((g) => g.dispose())
      mat.dispose()
    },
  }
}
