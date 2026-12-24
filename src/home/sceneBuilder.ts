// Small helper that collects primitive shapes and merges them into ONE mesh per material, so the
// whole home is drawn with a few dozen draw calls instead of several hundred (phones care).
// Three.js only; no React. Colours/textures are decided by the caller through the materials.
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Euler,
  Group,
  Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Texture,
  TorusGeometry,
  Vector3,
} from 'three'

import { uneven } from '../environment/surface.ts'

export type V3 = [number, number, number]

interface Slot {
  material: Material
  cast: boolean
  geos: BufferGeometry[]
}

function mergeNonIndexed(geos: BufferGeometry[]): BufferGeometry {
  let verts = 0
  for (const g of geos) verts += g.getAttribute('position').count
  const position = new Float32Array(verts * 3)
  const normal = new Float32Array(verts * 3)
  const uv = new Float32Array(verts * 2)
  let o = 0
  for (const g of geos) {
    const p = g.getAttribute('position')
    const n = g.getAttribute('normal')
    const t = g.getAttribute('uv')
    for (let i = 0; i < p.count; i++, o++) {
      position[o * 3] = p.getX(i)
      position[o * 3 + 1] = p.getY(i)
      position[o * 3 + 2] = p.getZ(i)
      normal[o * 3] = n.getX(i)
      normal[o * 3 + 1] = n.getY(i)
      normal[o * 3 + 2] = n.getZ(i)
      uv[o * 2] = t.getX(i)
      uv[o * 2 + 1] = t.getY(i)
    }
    g.dispose()
  }
  const out = new BufferGeometry()
  out.setAttribute('position', new BufferAttribute(position, 3))
  out.setAttribute('normal', new BufferAttribute(normal, 3))
  out.setAttribute('uv', new BufferAttribute(uv, 2))
  out.computeBoundingSphere()
  return out
}

/**
 * A box whose edges are rounded off by `r`: 24 corners that keep the normal of their own face, so the light runs over the edge
 * instead of stopping at it. Real furniture has no knife edges, and the thin highlight along them is what makes it look solid.
 */
export function softBox(w: number, h: number, d: number, r: number): BufferGeometry {
  const half = [w / 2, h / 2, d / 2]
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  const corner = (axis: number, s: readonly number[]): void => {
    const p = [0, 1, 2].map((i) => s[i] * (half[i] - (i === axis ? 0 : r)))
    const n = [0, 0, 0]
    n[axis] = s[axis]
    position.push(p[0], p[1], p[2])
    normal.push(n[0], n[1], n[2])
    const u = [p[0] / w, p[1] / h, p[2] / d]
    if (axis === 0) uv.push(0.5 - s[0] * u[2], 0.5 + u[1])
    else if (axis === 1) uv.push(0.5 + u[0], 0.5 - s[1] * u[2])
    else uv.push(0.5 + s[2] * u[0], 0.5 + u[1])
  }
  /** Pushes a triangle, turned so that it faces away from the middle. */
  const tri = (a: [number, number[]], b: [number, number[]], c: [number, number[]]): void => {
    const at = ([axis, s]: [number, number[]]) => [0, 1, 2].map((i) => s[i] * (half[i] - (i === axis ? 0 : r)))
    const [p, q, t] = [at(a), at(b), at(c)]
    const e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]
    const f = [t[0] - p[0], t[1] - p[1], t[2] - p[2]]
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]
    const out = n[0] * (p[0] + q[0] + t[0]) + n[1] * (p[1] + q[1] + t[1]) + n[2] * (p[2] + q[2] + t[2]) > 0
    for (const v of out ? [a, b, c] : [a, c, b]) corner(v[0], v[1])
  }
  for (let axis = 0; axis < 3; axis++) {
    const i = (axis + 1) % 3
    const j = (axis + 2) % 3
    const s = (a: number, b: number, c: number) => {
      const v = [0, 0, 0]
      v[axis] = a
      v[i] = b
      v[j] = c
      return v
    }
    for (const a of [-1, 1]) {
      // the face
      tri([axis, s(a, -1, -1)], [axis, s(a, 1, -1)], [axis, s(a, 1, 1)])
      tri([axis, s(a, -1, -1)], [axis, s(a, 1, 1)], [axis, s(a, -1, 1)])
      // the edge it shares with the next axis' face
      for (const b of [-1, 1]) {
        tri([axis, s(a, b, -1)], [axis, s(a, b, 1)], [i, s(a, b, 1)])
        tri([axis, s(a, b, -1)], [i, s(a, b, 1)], [i, s(a, b, -1)])
      }
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri([0, [x, y, z]], [1, [x, y, z]], [2, [x, y, z]])
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  return g
}

/** How much a box of this size is rounded: furniture and fittings are, walls and slabs keep their exact edges. */
function softness(size: V3): number {
  const small = Math.min(size[0], size[1], size[2])
  const large = Math.max(size[0], size[1], size[2])
  return small < 0.018 || large > 5 || small > 1.6 ? 0 : Math.min(0.016, small * 0.28)
}

export class Batch {
  private slots = new Map<string, Slot>()
  private m = new Matrix4()
  private q = new Quaternion()
  private e = new Euler()
  private p = new Vector3()
  private s = new Vector3()

  /** Adds any geometry, positioned with `pos` and rotated (YXZ order, radians) by `rot`. */
  add(material: Material, geo: BufferGeometry, pos: V3, rot: V3 = [0, 0, 0], cast = true, scale: V3 = [1, 1, 1]): void {
    const key = `${material.uuid}|${cast ? 1 : 0}`
    let slot = this.slots.get(key)
    if (!slot) {
      slot = { material, cast, geos: [] }
      this.slots.set(key, slot)
    }
    this.e.set(rot[0], rot[1], rot[2], 'YXZ')
    this.q.setFromEuler(this.e)
    this.p.set(pos[0], pos[1], pos[2])
    this.s.set(scale[0], scale[1], scale[2])
    this.m.compose(this.p, this.q, this.s)
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    g.applyMatrix4(this.m)
    slot.geos.push(g)
    geo.dispose()
  }

  box(material: Material, size: V3, pos: V3, rot?: V3, cast = true): void {
    const r = softness(size)
    this.add(material, r > 0 ? softBox(size[0], size[1], size[2], r) : new BoxGeometry(size[0], size[1], size[2]), pos, rot, cast)
  }

  /** An upholstered block: a box with its edges rounded by `r` metres (seats, backs, mattresses, cushions). */
  cushion(material: Material, size: V3, pos: V3, r: number, rot?: V3, cast = true): void {
    this.add(material, softBox(size[0], size[1], size[2], Math.min(r, Math.min(size[0], size[1], size[2]) * 0.49)), pos, rot, cast)
  }

  /** A cylinder with a texture repeated round it and up it. */
  tiled(material: Material, rTop: number, rBottom: number, height: number, pos: V3, seg: number, repeat: [number, number], cast = true): void {
    const g = new CylinderGeometry(rTop, rBottom, height, seg, 1, true)
    const uv = g.getAttribute('uv') as BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeat[0], uv.getY(i) * repeat[1])
    this.add(material, g, pos, [0, 0, 0], cast)
  }

  cyl(material: Material, rTop: number, rBottom: number, height: number, pos: V3, seg = 16, rot?: V3, cast = true): void {
    this.add(material, new CylinderGeometry(rTop, rBottom, height, seg), pos, rot, cast)
  }

  sphere(material: Material, r: number, pos: V3, seg = 12, scale?: V3, cast = true): void {
    this.add(material, new SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), pos, [0, 0, 0], cast, scale)
  }

  torus(material: Material, r: number, tube: number, pos: V3, rot?: V3, cast = false): void {
    this.add(material, new TorusGeometry(r, tube, 8, 40), pos, rot, cast)
  }

  /** A flat rectangle; `uvScale` repeats a texture (uv × scale). By default lies flat and faces up. */
  plane(material: Material, w: number, h: number, pos: V3, rot: V3 = [-Math.PI / 2, 0, 0], uvScale: [number, number] = [1, 1], cast = false): void {
    const g = new PlaneGeometry(w, h)
    const uv = g.getAttribute('uv') as BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale[0], uv.getY(i) * uvScale[1])
    this.add(material, g, pos, rot, cast)
  }

  /**
   * A box whose four sides repeat a texture: one tile per `bay` metres of width and `tile` metres of
   * height (rounded to whole tiles, so windows never get cut). Top and bottom keep plain 0..1 uv.
   */
  facadeBox(material: Material, size: V3, pos: V3, bay: number, tile: number, cast = true): void {
    const g = new BoxGeometry(size[0], size[1], size[2])
    const uv = g.getAttribute('uv') as BufferAttribute
    const tiles = (len: number, per: number) => Math.max(1, Math.round(len / per))
    const nv = tiles(size[1], tile)
    for (let i = 0; i < uv.count; i++) {
      // BoxGeometry stores four vertices per face: +x, -x, +y, -y, +z, -z
      const face = Math.floor(i / 4)
      let su = 1
      let sv = 1
      if (face < 2) {
        su = tiles(size[2], bay)
        sv = nv
      } else if (face >= 4) {
        su = tiles(size[0], bay)
        sv = nv
      }
      uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv)
    }
    this.add(material, g, pos, [0, 0, 0], cast)
  }

  build(): Group {
    const group = new Group()
    for (const slot of this.slots.values()) {
      uneven(slot.material)
      const mesh = new Mesh(mergeNonIndexed(slot.geos), slot.material)
      mesh.castShadow = slot.cast
      mesh.receiveShadow = true
      group.add(mesh)
    }
    this.slots.clear()
    return group
  }
}

/** A vertical sheet of cloth with regular pleats, lying in the XY plane and facing +z. */
export function pleatedSheet(width: number, height: number, pleats: number, depth: number): BufferGeometry {
  const segs = pleats * 8
  const g = new PlaneGeometry(width, height, segs, 1)
  const pos = g.getAttribute('position') as BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    pos.setZ(i, depth * Math.sin((x / width) * pleats * Math.PI * 2))
  }
  g.computeVertexNormals()
  return g
}

/** Frees the geometry, materials and textures of everything under `root`. */
export function disposeGroup(root: Group): void {
  const mats = new Set<Material>()
  root.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    mesh.geometry.dispose()
    const mm = mesh.material
    for (const x of Array.isArray(mm) ? mm : [mm]) mats.add(x)
  })
  const texs = new Set<Texture>()
  for (const mat of mats) {
    const std = mat as MeshStandardMaterial
    if (std.map) texs.add(std.map)
    if (std.emissiveMap) texs.add(std.emissiveMap)
    if (std.normalMap) texs.add(std.normalMap)
    if (std.roughnessMap) texs.add(std.roughnessMap)
    mat.dispose()
  }
  for (const t of texs) t.dispose()
}
