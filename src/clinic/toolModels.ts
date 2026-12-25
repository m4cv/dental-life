// The instruments as small 3D models (cm), built in code: the working tip is at the origin and the handle goes up (+y).
import { BoxGeometry, CapsuleGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material } from 'three'
import { softBox } from '../home/sceneBuilder.ts'
import type { ToolId } from './tools.ts'

type Keep = <T extends { dispose: () => void }>(x: T) => T

export function buildTool(id: ToolId, keep: Keep): Group {
  const g = new Group()
  const steel = keep(new MeshStandardMaterial({ color: '#d5dade', metalness: 0.92, roughness: 0.24 }))
  const plain = (color: string, rough = 0.5) => keep(new MeshStandardMaterial({ color, roughness: rough }))
  const add = (geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new Mesh(keep(geo), mat)
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    m.castShadow = true
    g.add(m)
    return m
  }
  const wire = (pts: [number, number, number][], r: number, mat: Material, end = r) => {
    const t = new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), 28, r, 8)
    if (end !== r) {
      const p = t.getAttribute('position')
      const c = new CatmullRomCurve3(pts.map((q) => new Vector3(...q)))
      for (let i = 0; i < p.count; i++) {
        const u = Math.floor(i / 9) / 28
        const m = c.getPointAt(u)
        const k = end / r + (1 - end / r) * u
        p.setXYZ(i, m.x + (p.getX(i) - m.x) * k, m.y + (p.getY(i) - m.y) * k, m.z + (p.getZ(i) - m.z) * k)
      }
    }
    return add(t, mat)
  }
  /** A slim hand instrument: its shaft from y0 up, with a knurled grip. */
  const handle = (y0: number, x = 0) => {
    add(new CylinderGeometry(0.17, 0.1, 0.7, 14), steel, x, y0 + 0.35, 0)
    add(new CylinderGeometry(0.2, 0.2, 6.5, 14), steel, x, y0 + 3.9, 0)
    for (let i = 0; i < 9; i++) add(new TorusGeometry(0.2, 0.018, 6, 16), steel, x, y0 + 1.0 + i * 0.16, 0, Math.PI / 2)
  }
  const handpiece = (bur: Material, slim: boolean, spin: BufferGeometry) => {
    const b = add(spin, bur, 0, 0.2, 0)
    b.name = 'spin'
    add(new CylinderGeometry(0.035, 0.035, 0.5, 8), steel, 0, 0.45, 0)
    add(new CylinderGeometry(0.42, 0.36, 0.75, 22), steel, 0, 1.0, 0)
    add(new SphereGeometry(0.42, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel, 0, 1.37, 0)
    wire([[0, 1.05, 0], [0.7, 1.25, 0], [1.6, 1.9, 0], [3.4, 3.6, 0], [5.6, 5.9, 0]], slim ? 0.3 : 0.4, steel, 0.24)
  }
  switch (id) {
    case 'mirror':
      add(new CylinderGeometry(0.75, 0.75, 0.08, 32), steel, 0, 0, 0, 0.5)
      handle(0.6)
      break
    case 'probe':
      wire([[0, 0, 0], [0.12, 0.35, 0], [0.4, 0.75, 0], [0.25, 1.25, 0], [0, 1.7, 0]], 0.07, steel, 0.015)
      handle(1.6)
      break
    case 'perioProbe': {
      wire([[0, 0, 0], [0.02, 0.6, 0], [0.12, 1.1, 0], [0.45, 1.4, 0], [0.1, 1.9, 0]], 0.07, steel, 0.025)
      const black = plain('#16181c')
      for (const y of [0.3, 0.55, 0.85]) add(new CylinderGeometry(0.045, 0.042, 0.1, 10), black, 0.015, y, 0)
      handle(1.8)
      break
    }
    case 'excavator':
      add(new SphereGeometry(0.11, 14, 10), steel, 0, 0.05, 0).scale.set(1, 0.55, 1.2)
      wire([[0, 0.08, 0], [0.2, 0.45, 0], [0.25, 0.9, 0], [0, 1.5, 0]], 0.07, steel, 0.04)
      handle(1.4)
      break
    case 'curette':
      wire([[-0.12, 0.1, 0], [0.05, 0, 0], [0.22, 0.25, 0], [0.12, 0.8, 0], [0.4, 1.3, 0], [0, 1.9, 0]], 0.08, steel, 0.03)
      handle(1.8)
      break
    case 'elevator':
      add(softBox(0.3, 1.5, 0.09, 0.04), steel, 0, 0.75, 0)
      add(new CylinderGeometry(0.13, 0.13, 1.6, 12), steel, 0, 2.2, 0)
      add(new CapsuleGeometry(0.5, 2.4, 8, 20), steel, 0, 4.6, 0)
      break
    case 'forceps':
      for (const s of [-1, 1]) {
        wire([[s * 0.36, -0.1, 0], [s * 0.62, 0.55, 0], [s * 0.3, 1.5, 0], [-s * 0.35, 2.6, 0], [-s * 0.8, 4.4, 0], [-s * 0.7, 7, 0]], 0.17, steel, 0.09)
      }
      add(new CylinderGeometry(0.34, 0.34, 0.5, 20), steel, 0, 1.95, 0, Math.PI / 2)
      break
    case 'syringe': {
      add(new CylinderGeometry(0.018, 0.012, 2.6, 8), steel, 0, 1.3, 0)
      add(new CylinderGeometry(0.14, 0.09, 0.5, 14), plain('#e8b93c'), 0, 2.8, 0)
      add(new CylinderGeometry(0.34, 0.34, 3.6, 22), steel, 0, 4.8, 0)
      add(new CylinderGeometry(0.3, 0.3, 2.6, 18), plain('#e9f2f4', 0.1), 0.08, 4.7, 0.08)
      add(new CylinderGeometry(0.07, 0.07, 1.8, 10), steel, 0, 7.4, 0)
      add(new TorusGeometry(0.42, 0.07, 10, 24), steel, 0, 8.6, 0)
      add(softBox(1.7, 0.14, 0.3, 0.06), steel, 0, 6.6, 0)
      break
    }
    case 'highSpeed':
      handpiece(steel, false, new CylinderGeometry(0.06, 0.045, 0.4, 10))
      break
    case 'crownBur':
      handpiece(plain('#8f9aa3', 0.8), false, new CylinderGeometry(0.075, 0.035, 0.75, 12))
      break
    case 'slowSpeed':
      handpiece(steel, true, new SphereGeometry(0.1, 12, 10))
      break
    case 'polisher':
      handpiece(plain('#b5432f', 0.8), true, new CylinderGeometry(0.4, 0.4, 0.03, 26))
      break
    case 'prophy':
      handpiece(plain('#8a94c8', 0.7), true, new LatheGeometry([new Vector2(0.26, -0.18), new Vector2(0.2, 0.05), new Vector2(0.06, 0.2)], 20))
      break
    case 'scaler':
      wire([[0, 0, 0], [0.25, 0.25, 0], [0.4, 0.7, 0], [0.2, 1.4, 0]], 0.09, steel, 0.035)
      add(new CylinderGeometry(0.32, 0.16, 0.8, 20), plain('#d7dde2'), 0.15, 1.8, 0)
      add(new CylinderGeometry(0.36, 0.34, 6, 22), plain('#eef1f3', 0.35), 0.15, 5.1, 0)
      break
    case 'etch':
    case 'bond':
    case 'composite':
    case 'irrigation':
    case 'medicament': {
      const inside = { etch: '#2f6fd8', bond: '#f2e39a', composite: '#efe6d0', irrigation: '#dff1f5', medicament: '#f7f7f2' }[id]
      if (id === 'bond') {
        add(new SphereGeometry(0.11, 12, 10), plain('#f0e36b', 0.8), 0, 0.08, 0)
        add(new CylinderGeometry(0.06, 0.05, 1.2, 8), plain('#e35d8f'), 0.02, 0.7, 0)
        add(new CylinderGeometry(0.12, 0.12, 5, 12), plain('#e35d8f'), 0.02, 3.7, 0)
        break
      }
      const tip = id === 'composite' ? 0.13 : 0.04
      add(new CylinderGeometry(tip * 1.6, tip, 1.5, 12), id === 'irrigation' ? steel : plain('#2b2f36'), 0, 0.75, 0)
      add(new CylinderGeometry(0.2, 0.12, 0.35, 14), plain('#2b2f36'), 0, 1.6, 0)
      add(new CylinderGeometry(0.4, 0.4, 3.4, 22), plain(inside, 0.25), 0, 3.45, 0)
      add(new CylinderGeometry(0.12, 0.12, 1.4, 10), plain('#f4f4f4'), 0, 5.8, 0)
      add(new CylinderGeometry(0.42, 0.42, 0.1, 20), plain('#f4f4f4'), 0, 6.5, 0)
      break
    }
    case 'curing': {
      add(new CylinderGeometry(0.4, 0.4, 0.25, 24), plain('#2a2d33'), 0, 0.55, 0)
      const lit = add(new CylinderGeometry(0.33, 0.33, 0.02, 24), keep(new MeshBasicMaterial({ color: '#6ab4ff' })), 0, 0.42, 0)
      lit.name = 'glow'
      const cone = add(new ConeGeometry(0.45, 0.8, 24, 1, true), keep(new MeshBasicMaterial({ color: '#4a9cff', transparent: true, opacity: 0.4, depthWrite: false })), 0, 0.1, 0)
      cone.name = 'glow'
      cone.castShadow = false
      wire([[0, 0.65, 0], [0.4, 1.0, 0], [1.3, 1.8, 0], [3, 3.5, 0], [5, 5.6, 0]], 0.42, plain('#e9ecef', 0.35), 0.3)
      break
    }
    case 'kFile':
    case 'apexLocator':
    case 'guttaPercha': {
      if (id === 'guttaPercha') {
        add(new CylinderGeometry(0.06, 0.02, 1.9, 10), plain('#e07f5a', 0.7), 0, 0.5, 0)
        for (const s of [-1, 1]) wire([[0, 1.3, 0], [s * 0.25, 2.4, 0], [s * 0.42, 4.5, 0], [s * 0.1, 7, 0]], 0.09, steel, 0.05)
        break
      }
      add(new CylinderGeometry(0.035, 0.012, 1.9, 8), steel, 0, 0.55, 0)
      add(new CylinderGeometry(0.1, 0.1, 0.1, 14), plain('#d43c3c'), 0, 1.15, 0)
      add(new CapsuleGeometry(0.17, 0.7, 6, 14), plain('#e8c327', 0.4), 0, 1.95, 0)
      if (id === 'apexLocator') {
        add(softBox(0.35, 0.16, 0.2, 0.05), plain('#30343b'), 0.1, 1.42, 0)
        wire([[0.25, 1.42, 0], [1.2, 1.7, 0.2], [2.4, 2.9, 0.4], [4, 5, 0.6]], 0.045, plain('#30343b'))
      }
      break
    }
    case 'dam':
      for (const s of [-1, 1]) wire([[s * 0.5, 0.1, 0], [s * 0.75, 0.9, 0], [s * 0.35, 2.6, 0], [-s * 0.4, 4.2, 0], [-s * 0.8, 7, 0]], 0.12, steel, 0.07)
      break
    case 'matrix':
    case 'cord':
    case 'suture': {
      for (const s of [-1, 1]) wire([[s * 0.05, 0, 0], [s * 0.16, 1.4, 0], [-s * 0.2, 3.2, 0], [-s * 0.65, 6.5, 0]], 0.1, steel, 0.05)
      add(new CylinderGeometry(0.17, 0.17, 0.25, 14), steel, 0, 2.2, 0, Math.PI / 2)
      if (id === 'suture') {
        add(new TorusGeometry(0.42, 0.03, 8, 24, Math.PI * 1.05), steel, 0.05, 0.05, 0, 0, 0, Math.PI)
        wire([[-0.37, 0.05, 0], [-0.9, 0.5, 0.2], [-1.3, 1.6, 0.4], [-0.9, 3, 0.6]], 0.014, plain('#1b1e2a'))
      }
      if (id === 'cord') wire([[0, 0, 0], [-0.3, 0.35, 0.1], [-0.8, 0.5, 0.3], [-1.2, 1.1, 0.2]], 0.045, plain('#25365e', 0.9))
      if (id === 'matrix') add(new CylinderGeometry(0.4, 0.4, 0.55, 24, 1, true, 0, 2.2), steel, -0.35, 0.1, 0)
      break
    }
    case 'temporary':
      add(new SphereGeometry(0.2, 14, 12), plain('#f6f4ee', 0.7), 0, 0.12, 0)
      wire([[0, 0.2, 0], [0.18, 0.7, 0], [0, 1.4, 0]], 0.09, steel, 0.07)
      handle(1.3)
      break
    case 'gauze':
      add(softBox(1.15, 0.5, 0.95, 0.18), plain('#f7f6f2', 0.95), 0, 0.28, 0, 0.62, 0, 0.5)
      break
    case 'paper':
      add(softBox(1.5, 0.02, 0.7, 0.005), plain('#b51f3c', 0.8), -0.3, 0.12, 0, 0.62, 0, 0.62)
      for (const s of [-1, 1]) wire([[0.35, 0.3, s * 0.03], [0.6, 1.4, s * 0.14], [0.75, 4.5, s * 0.22], [0.8, 7, 0]], 0.08, steel)
      break
    case 'shade': {
      const tones = ['#f3ecd9', '#efe4c9', '#e8d9b6', '#dfcca2']
      tones.forEach((t, i) => {
        add(softBox(0.42, 0.85, 0.2, 0.09), plain(t, 0.25), -0.5 + i * 0.55, 0.2 + i * 0.1, 0.3)
        add(new CylinderGeometry(0.05, 0.05, 0.9, 8), steel, -0.5 + i * 0.55, 1.0 + i * 0.1, 0.3)
      })
      add(softBox(2.5, 0.4, 0.3, 0.08), plain('#23262c'), 0.33, 1.7, 0.3, 0, 0, 0.18)
      break
    }
    case 'impression':
      add(new TorusGeometry(1.0, 0.45, 14, 36, Math.PI), steel, 0, 0.55, -0.4, -Math.PI / 2)
      add(new TorusGeometry(1.0, 0.4, 14, 36, Math.PI), plain('#7b6cc4', 0.6), 0, 0.42, -0.4, -Math.PI / 2)
      add(softBox(0.5, 0.12, 2.6, 0.05), steel, 0, 0.75, 1.9)
      break
    default:
      add(new BoxGeometry(0.2, 2, 0.2), steel, 0, 1, 0)
  }
  return g
}
