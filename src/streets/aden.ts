// The look of Aden on every building and along the kerbs: facades, signs, air conditioners, tanks and solar panels on the roofs, the
// named buildings of Ninety Street, the public garden, gantries, kerbs, trees and the blocks of Inma. Three.js only; no React.
import { BoxGeometry, CylinderGeometry, MeshStandardMaterial, PlaneGeometry, type BufferAttribute, type Material } from 'three'
import { glows } from '../environment/glow.ts'
import { foliage, hedgeRow, type PlantMaterials } from '../environment/plants.ts'
import { surfaced } from '../environment/surface.ts'
import type { Batch, V3 } from '../home/sceneBuilder.ts'
import { STREET_SHOPS } from '../life/places.ts'
import { FLOOR_H, PARAPET_H, type Front, type Lot, type Rect } from '../street/streetLayout.ts'
import { pavingTexture } from '../street/streetTextures.ts'
import { NAME_SIGNS, SHOP_SIGNS, balconyBay, bareBay, curtainWall, dustyGround, gratedBay, kerbPaint, sandGround, signSheet, stoneBay } from './adenTextures.ts'

/** A plain box of twelve triangles: there are thousands of them along the road, so they go without the rounded edges of furniture. */
const box = (b: Batch, m: Material, size: V3, pos: V3, rot?: V3, cast = true): void => b.add(m, new BoxGeometry(size[0], size[1], size[2]), pos, rot, cast)

const std = (color: string, roughness = 0.9, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness })

export function adenMaterials() {
  const signs = (rows: typeof SHOP_SIGNS, h: number) => {
    const map = signSheet(rows, h)
    return glows(new MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, roughness: 0.55 }), 0.12, 0.95)
  }
  // things of nearly the same colour share a material: every material is one more thing to draw in every stretch of road
  const white = std('#f1efe8', 0.7)
  const cream = std('#e9e0cd')
  const trim = std('#b0805a')
  return {
    stone: [0, 1, 2].map((t) => surfaced(stoneBay(t), { roughness: 0.92, depth: 1 })),
    balcony: [0, 1, 2].map((t) => surfaced(balconyBay(t), { roughness: 0.92, depth: 1 })),
    blue: surfaced(curtainWall(), { roughness: 0.25, depth: 0.4 }),
    bare: surfaced(bareBay(), { roughness: 0.97, depth: 1.2 }),
    sandy: surfaced(sandGround(), { roughness: 1, depth: 0.8 }),
    dusty: surfaced(dustyGround(), { roughness: 1, depth: 0.7 }),
    grated: [0, 1, 2].map((t) => surfaced(gratedBay(t), { roughness: 0.92, depth: 1 })),
    pinkTile: surfaced(pavingTexture(), { roughness: 0.92, depth: 0.8 }, '#e6bda8'),
    kerb: surfaced(kerbPaint(), { roughness: 0.85, depth: 0.5 }),
    shopSigns: signs(SHOP_SIGNS, 128),
    nameSigns: signs(NAME_SIGNS, 144),
    cream,
    trim,
    white,
    acUnit: white,
    dark: std('#22252a', 0.6),
    darkGlass: std('#1d2c3a', 0.12, 0.3),
    solar: std('#15233f', 0.18, 0.4),
    steel: std('#8d949b', 0.45, 0.6),
    tankWhite: white,
    rust: trim,
    concrete: cream,
    lawn: std('#6d9a48', 1),
    water: std('#5fa9b8', 0.08, 0.1),
    dome: std('#2f7f6a', 0.45),
  }
}
export type AdenMats = ReturnType<typeof adenMaterials>

const hash = (text: string, k: number): number => {
  let h = 2166136261 ^ (k * 977)
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  h ^= h >>> 13
  h = Math.imul(h, 0x5bd1e995)
  return (((h ^ (h >>> 15)) >>> 0) % 10000) / 10000
}

/** The street side of a building: points and sizes measured along it (`u`, to the right as one looks at it), up, and out of the wall. */
export function frontOf(r: Rect, face: Lot['face']) {
  const cx = (r.x0 + r.x1) / 2
  const cz = (r.z0 + r.z1) / 2
  const ew = face === 'E' || face === 'W'
  const len = ew ? r.z1 - r.z0 : r.x1 - r.x0
  const depth = ew ? r.x1 - r.x0 : r.z1 - r.z0
  const at = (u: number, y: number, out: number): V3 =>
    face === 'S' ? [cx + u, y, r.z1 + out] : face === 'N' ? [cx - u, y, r.z0 - out] : face === 'E' ? [r.x1 + out, y, cz - u] : [r.x0 - out, y, cz + u]
  const size = (along: number, h: number, out: number): V3 => (ew ? [out, h, along] : [along, h, out])
  const ry = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 }[face]
  return { len, depth, at, size, ry, ew }
}
type FrontLine = ReturnType<typeof frontOf>

/** One line of a sign sheet as a board on a wall. */
export function board(b: Batch, m: AdenMats, sheet: 'shopSigns' | 'nameSigns', row: number, w: number, h: number, pos: V3, ry: number): void {
  const n = sheet === 'shopSigns' ? SHOP_SIGNS.length : NAME_SIGNS.length
  const g = new PlaneGeometry(w, h)
  const uv = g.getAttribute('uv') as BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / n)
  b.add(m[sheet], g, pos, [0, ry, 0], false)
}
const nameRow = (name: string | undefined) => Math.max(0, NAME_SIGNS.findIndex((s) => name !== undefined && s.text.startsWith(name)))

/** A name in a frame on the wall (or standing on the roof). */
function nameBoard(b: Batch, m: AdenMats, f: FrontLine, name: string | undefined, u: number, y: number, w: number, out = 0.2): void {
  const h = w / 7.1
  box(b, m.dark, f.size(w + 0.2, h + 0.2, 0.16), f.at(u, y, out))
  board(b, m, 'nameSigns', nameRow(name), w, h, f.at(u, y, out + 0.09), f.ry)
}

function balcony(b: Batch, m: AdenMats, f: FrontLine, u: number, floorY: number, w: number, out: number, mat: Material): void {
  box(b, m.cream, f.size(w, 0.14, out), f.at(u, floorY + 0.02, out / 2))
  box(b, mat, f.size(w, 0.86, 0.09), f.at(u, floorY + 0.52, out - 0.045), undefined, false)
  for (const s of [-1, 1]) box(b, mat, f.size(0.09, 0.86, out - 0.09), f.at(u + s * (w / 2 - 0.045), floorY + 0.52, (out - 0.09) / 2), undefined, false)
  box(b, m.white, f.size(w + 0.06, 0.06, 0.15), f.at(u, floorY + 0.97, out - 0.045), undefined, false)
}

function acUnit(b: Batch, m: AdenMats, f: FrontLine, u: number, y: number): void {
  box(b, m.acUnit, f.size(0.85, 0.56, 0.32), f.at(u, y, 0.2), undefined, false)
  box(b, m.steel, f.size(0.42, 0.4, 0.02), f.at(u - 0.14, y, 0.37), undefined, false)
}

/** What stands on the flat roofs: tanks, solar panels on racks, dishes, columns that wait for the next floor. */
export function roofThings(b: Batch, m: AdenMats, lot: Lot, y: number): void {
  const r = lot.rect
  const f = frontOf(r, lot.face)
  const k = (i: number) => hash(lot.id, 40 + i)
  const X = (t: number) => r.x0 + 1.6 + t * Math.max(0, r.x1 - r.x0 - 3.2)
  const Z = (t: number) => r.z0 + 1.6 + t * Math.max(0, r.z1 - r.z0 - 3.2)
  if (k(0) < 0.5) {
    const [x, z] = [X(k(1)), Z(k(2))]
    for (const d of [0, 1.35]) b.cyl(k(3) < 0.6 ? m.tankWhite : m.dark, 0.55, 0.55, 1.2, [x + d - 0.7, y + 0.75, z], 12, undefined, false)
  }
  if (k(4) < 0.45) {
    const [x, z] = [X(0.3 + 0.4 * k(5)), Z(0.3 + 0.4 * k(6))]
    for (let i = -2; i <= 2; i++) box(b, m.solar, [1.02, 0.05, 1.9], [x + i * 1.08, y + 0.85, z], [0.32, 0, 0], false)
    for (const i of [-2.4, 2.4]) box(b, m.steel, [0.05, 0.9, 0.05], [x + i, y + 0.45, z], undefined, false)
  }
  if (k(7) < 0.5) b.add(m.white, new CylinderGeometry(0.5, 0.12, 0.2, 14), f.at((k(8) - 0.5) * (f.len - 3), y + 0.75, -1.2), [-0.9, 0.6, 0], false)
  if (k(9) < 0.2 && lot.style !== 'closing') {
    for (let i = 0; i < 4; i++)
      for (const o of [-1, -f.depth * 0.5]) {
        const p = f.at((i / 3 - 0.5) * (f.len - 1.2), y + 0.65, o)
        box(b, m.concrete, [0.32, 1.3, 0.32], p, undefined, false)
        for (const d of [-0.1, 0.1]) box(b, m.rust, [0.025, 0.7, 0.025], [p[0] + d, y + 1.6, p[2] + d], undefined, false)
      }
  }
}

/** Which face the upper floors of an ordinary building wear; null = the painted walls of before. */
export function upperMaterial(m: AdenMats, lot: Lot): { mat: Material; balconies: boolean } | null {
  const h = hash(lot.id, 21)
  const t = Math.floor(hash(lot.id, 22) * 3)
  if (lot.style === 'flats') return h < 0.45 ? { mat: m.balcony[lot.tint % 3], balconies: true } : { mat: m.stone[lot.tint % 3], balconies: h < 0.7 }
  if (lot.style === 'shop') return h < 0.34 ? { mat: m.stone[t], balconies: h < 0.12 } : h < 0.66 ? { mat: m.balcony[t], balconies: true } : h < 0.76 ? { mat: m.blue, balconies: false } : h < 0.85 ? { mat: m.bare, balconies: false } : null
  return h < 0.3 ? { mat: m.stone[t], balconies: false } : null
}

/** Signs over the shops, balconies and air conditioners on the street side. */
export function dress(b: Batch, m: AdenMats, lot: Lot, balconies: boolean): void {
  const f = frontOf(lot.rect, lot.face)
  if (lot.style === 'shop') {
    const n = Math.max(1, Math.round(f.len / 6.6))
    const w = f.len / n
    for (let i = 0; i < n; i++) {
      const u = -f.len / 2 + (i + 0.5) * w
      const p = f.at(u, 3.42, 0.1)
      // the three shops she can go into have their own signs
      if (lot.face === 'E' && STREET_SHOPS.some((s) => Math.abs(p[2] - s.z) < (s.w + w) / 2 && Math.abs(p[0] - 64) < 1)) continue
      box(b, m.dark, f.size(w - 0.3, 0.86, 0.16), f.at(u, 3.42, 0.06), undefined, false)
      board(b, m, 'shopSigns', Math.floor(hash(lot.id, i) * SHOP_SIGNS.length), w - 0.42, 0.76, f.at(u, 3.42, 0.15), f.ry)
    }
  }
  if (lot.style === 'flats' || lot.style === 'closing') {
    // the way in: a porch with a steel door between two pillars
    box(b, m.dark, f.size(1.7, 2.5, 0.1), f.at(0, 1.25, 0.06), undefined, false)
    box(b, m.trim, f.size(0.75, 2.2, 0.06), f.at(-0.42, 1.12, 0.13), undefined, false)
    box(b, m.trim, f.size(0.75, 2.2, 0.06), f.at(0.42, 1.12, 0.13), undefined, false)
    box(b, m.cream, f.size(3, 0.22, 1.2), f.at(0, 2.75, 0.6))
    for (const s of [-1, 1]) box(b, m.cream, f.size(0.24, 2.7, 0.24), f.at(s * 1.3, 1.35, 1))
  }
  const bays = Math.max(1, Math.round(f.len / FLOOR_H))
  const bay = f.len / bays
  for (let fl = 0; fl < lot.floors - 1; fl++) {
    const y = lot.groundH + fl * FLOOR_H
    for (let i = 0; i < bays; i++) {
      const u = -f.len / 2 + (i + 0.5) * bay
      if (balconies && (lot.style === 'flats' ? (i % 4 === 1 || i % 4 === 2) : i % 2 === (lot.accent & 1))) balcony(b, m, f, u, y, bay * 0.86, 1.05, lot.accent % 2 ? m.cream : m.trim)
      else if (hash(lot.id, 100 + fl * 31 + i) < 0.2) acUnit(b, m, f, u + bay * 0.33, y + 0.62)
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The named buildings
// ---------------------------------------------------------------------------------------------

/** Draws a landmark that fills its lot. */
export function landmark(b: Batch, m: AdenMats, lot: Lot): void {
  const r = lot.rect
  const f = frontOf(r, lot.face)
  const H = lot.height
  const G = lot.groundH
  /** A block of the building: from u0 to u1 along the street, its front `back` metres behind the wall line. */
  const block = (mat: Material, u0: number, u1: number, y0: number, y1: number, back = 0, bay = FLOOR_H) => {
    const d = f.depth - back
    b.facadeBox(mat, f.size(u1 - u0, y1 - y0, d), f.at((u0 + u1) / 2, (y0 + y1) / 2, -back - d / 2), bay, FLOOR_H)
  }
  const cap = (u0: number, u1: number, y: number, back = 0, mat: Material = m.cream) => box(b, mat, f.size(u1 - u0 + 0.3, PARAPET_H, f.depth - back + 0.3), f.at((u0 + u1) / 2, y + PARAPET_H / 2, -back - (f.depth - back) / 2))
  const L = f.len / 2
  const entrance = (u: number, w: number) => {
    box(b, m.darkGlass, f.size(w, 3, 0.1), f.at(u, 1.5, 0.05), undefined, false)
    for (let i = 0; i <= 4; i++) box(b, m.steel, f.size(0.07, 3, 0.07), f.at(u - w / 2 + (i * w) / 4, 1.5, 0.11), undefined, false)
    box(b, m.white, f.size(w + 1.6, 0.26, 2.2), f.at(u, 3.25, 1.1))
    for (const s of [-1, 1]) b.cyl(m.white, 0.13, 0.13, 3.1, f.at(u + s * (w / 2 + 0.5), 1.55, 1.9), 10)
  }
  const floors = (from: number, fn: (y: number, i: number) => void) => {
    for (let i = from; i < lot.floors - 1; i++) fn(G + i * FLOOR_H, i)
  }
  switch (lot.kind) {
    case 'hotel': {
      block(m.stone[2], -L, L, 0, G)
      block(m.balcony[2], -L, L, G, H)
      box(b, m.blue, f.size(4.2, H - G, 0.5), f.at(0, (G + H) / 2, 0.2))
      const bays = Math.round(f.len / FLOOR_H)
      floors(0, (y) => {
        for (let i = 0; i < bays; i++) {
          const u = -L + (i + 0.5) * (f.len / bays)
          if (Math.abs(u) > 3) balcony(b, m, f, u, y, (f.len / bays) * 0.88, 1.15, m.white)
        }
      })
      cap(-L, L, H, 0, m.trim)
      entrance(0, 5)
      nameBoard(b, m, f, lot.name, 0, H + PARAPET_H + 1.1, Math.min(13, f.len - 3), -0.2)
      nameBoard(b, m, f, lot.name, 0, G + 0.5, 7.5, 0.6)
      break
    }
    case 'hospital': {
      block(m.stone[2], -L, L, 0, G)
      block(m.stone[2], -L, -7, G, H - 2 * FLOOR_H, 1.2)
      block(m.stone[2], 7, L, G, H - FLOOR_H, 1.2)
      block(m.blue, -7, 7, G, H)
      cap(-L, -7, H - 2 * FLOOR_H, 1.2)
      cap(7, L, H - FLOOR_H, 1.2)
      cap(-7, 7, H, 0, m.white)
      // white fins that step up toward the middle
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) box(b, m.white, f.size(0.35, H - 1.5 - i * 2.2, 1.3), f.at(s * (7.4 + i * 2.6), (H - 1.5 - i * 2.2) / 2 + 0.6, -0.5))
      entrance(0, 7)
      nameBoard(b, m, f, lot.name, 0, H - 2.4, 12.6, 0.12)
      nameBoard(b, m, f, lot.name, -L + 8, G + 0.6, 12, 0.12)
      // the H that says hospital everywhere
      box(b, m.white, f.size(2.4, 2.4, 0.2), f.at(L - 3, H - FLOOR_H - 2.2, -1.05))
      for (const u of [-0.5, 0.5]) box(b, m.dome, f.size(0.36, 1.6, 0.1), f.at(L - 3 + u, H - FLOOR_H - 2.2, -0.92), undefined, false)
      box(b, m.dome, f.size(0.7, 0.34, 0.1), f.at(L - 3, H - FLOOR_H - 2.2, -0.92), undefined, false)
      break
    }
    case 'college':
      block(m.stone[0], -L, L, 0, H)
      cap(-L, L, H)
      for (let i = 0; i <= 6; i++) box(b, m.cream, f.size(0.5, H, 0.4), f.at(-L + 0.3 + (i * (f.len - 0.6)) / 6, H / 2, 0.15))
      box(b, m.blue, f.size(5, H - G - 1, 0.3), f.at(0, (G + H) / 2, 0.15))
      entrance(0, 5.5)
      nameBoard(b, m, f, lot.name, 0, H - 1.2, 12, 0.36)
      break
    case 'curved': {
      // the corner toward the roundabout is round: glass behind white ribs, floor after floor
      const R = 11
      const side = f.at(1, 0, 0)[2] > f.at(0, 0, 0)[2] ? -1 : 1
      const u0 = side < 0 ? -L + R : -L
      const u1 = side < 0 ? L : L - R
      block(m.stone[0], u0, u1, G, H)
      const c = f.at(side * (L - R), 0, -R)
      b.facadeBox(m.darkGlass, f.size(R, H, f.depth - R), f.at(side * (L - R / 2), H / 2, -R - (f.depth - R) / 2), 3, 3)
      b.cyl(m.darkGlass, R - 0.35, R - 0.35, H, [c[0], H / 2, c[2]], 40)
      for (let y = G; y < H; y += 0.8) {
        b.cyl(m.white, R, R, 0.26, [c[0], y, c[2]], 40, undefined, false)
        box(b, m.white, f.size(R, 0.26, f.depth - R), f.at(side * (L - R / 2) + side * 0.05, y, -R - (f.depth - R) / 2), undefined, false)
      }
      b.cyl(m.cream, R + 0.2, R + 0.2, 0.7, [c[0], H + 0.35, c[2]], 40)
      block(m.blue, u0, u1, 0, G)
      cap(u0, u1, H)
      nameBoard(b, m, f, lot.name, ((u0 + u1) / 2), G + 1.1, 13, 0.14)
      nameBoard(b, m, f, lot.name, ((u0 + u1) / 2), H + PARAPET_H + 1.1, 13, -0.3)
      break
    }
    case 'mall': {
      block(m.cream, -L, L, 0, H + 1.2)
      b.facadeBox(m.blue, f.size(f.len * 0.52, H - 1, 0.6), f.at(0, (H - 1) / 2 + 0.1, 0.25), FLOOR_H, FLOOR_H)
      for (const s of [-1, 1]) {
        for (let i = 0; i < 6; i++) box(b, m.trim, f.size(0.5, H + 0.4, 0.3), f.at(s * (f.len * 0.28 + i * 1.7), (H + 0.4) / 2, 0.15))
      }
      box(b, m.dark, f.size(f.len * 0.56, 1, 1.4), f.at(0, H - 0.2, 0.6))
      entrance(0, 9)
      nameBoard(b, m, f, lot.name, 0, H - 2.6, 17, 0.62)
      for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) box(b, m.solar, f.size(4.4, 0.06, 2), f.at(-L + 5 + i * 5.2, H + 2, -4 - j * 4.4), undefined, false)
      break
    }
    case 'library':
      block(m.stone[1], -L, L, 0, H)
      box(b, m.blue, f.size(f.len * 0.4, H - G - 0.8, 0.4), f.at(-f.len * 0.2, (G + H) / 2, 0.18))
      cap(-L, L, H, 0, m.trim)
      entrance(f.len * 0.2, 4)
      nameBoard(b, m, f, lot.name, 0, G + 0.4, 12, 0.5)
      break
    case 'hall': {
      block(m.blue, -L, L, 0, G)
      block(m.cream, -L, L, G, H)
      const n = Math.round(f.len / 4.4)
      for (let i = 0; i <= n; i++) box(b, m.concrete, f.size(0.6, H + 0.5, 0.8), f.at(-L + 0.3 + (i * (f.len - 0.6)) / n, (H + 0.5) / 2, 0.25))
      cap(-L, L, H, 0, m.concrete)
      nameBoard(b, m, f, lot.name, 0, G + 1.5, 15, 0.74)
      break
    }
    case 'mosque': {
      const y = 6
      block(m.stone[2], -L, L, 0, y, 1)
      cap(-L, L, y, 1, m.white)
      const c = f.at(0, 0, -f.depth / 2 - 0.5)
      b.cyl(m.white, 4.4, 4.6, 1.4, [c[0], y + 1.2, c[2]], 24)
      b.sphere(m.dome, 4.3, [c[0], y + 1.9, c[2]], 24, [1, 0.92, 1])
      b.cyl(m.steel, 0.05, 0.05, 1.6, [c[0], y + 6.6, c[2]], 6)
      const t = f.at(L - 1.9, 0, -2.6)
      box(b, m.white, [2.6, 9, 2.6], [t[0], 4.5, t[2]])
      b.cyl(m.white, 0.95, 1.1, 10, [t[0], 14, t[2]], 16)
      for (const h of [9.1, 16.4]) b.cyl(m.cream, 1.7, 1.2, 0.7, [t[0], h, t[2]], 16)
      b.cyl(m.white, 0.7, 0.8, 2.4, [t[0], 20.1, t[2]], 14)
      b.add(m.dome, new CylinderGeometry(0.02, 0.85, 2, 14), [t[0], 22.2, t[2]])
      for (let i = -2; i <= 2; i++) box(b, m.white, f.size(0.35, 4.6, 0.35), f.at(i * 2.6, 2.3, -0.5))
      box(b, m.white, f.size(11.4, 0.5, 1.4), f.at(0, 4.8, -0.5))
      break
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Along the road
// ---------------------------------------------------------------------------------------------

/** Black-and-white kerb stones along z at `x` (or along x at `z`), left out in the gaps. */
export function kerb(at: (x: number, z: number) => Batch, m: AdenMats, axis: 'x' | 'z', fixed: number, a0: number, a1: number, gaps: readonly [number, number][]): void {
  const cuts = gaps.filter(([p, q]) => q > a0 && p < a1).sort((p, q) => p[0] - q[0])
  let from = a0
  const piece = (p: number, q: number) => {
    for (let a = p; a < q - 0.5; a += 40) {
      const e = Math.min(q, a + 40)
      const c = (a + e) / 2
      const [x, z] = axis === 'z' ? [fixed, c] : [c, fixed]
      at(x, z).facadeBox(m.kerb, axis === 'z' ? [0.2, 0.17, e - a] : [e - a, 0.17, 0.2], [x, 0.02, z], 2, 1, false)
    }
  }
  for (const [p, q] of cuts) {
    if (p > from) piece(from, p)
    from = Math.max(from, q)
  }
  if (from < a1) piece(from, a1)
}

/** The open strip beside the road, with the lines of the car parks. */
export function frontage(at: (x: number, z: number) => Batch, m: AdenMats, line: Material, fr: Front, y: number): void {
  const r = fr.rect
  const mat = fr.kind === 'sand' ? m.sandy : fr.kind === 'park' ? m.dusty : m.pinkTile
  const per = fr.kind === 'sand' ? 6 : fr.kind === 'park' ? 5 : 2
  for (let z = r.z0; z < r.z1 - 0.01; z += 55) {
    const e = Math.min(r.z1, z + 55)
    const w = r.x1 - r.x0
    at((r.x0 + r.x1) / 2, (z + e) / 2).plane(mat, w, e - z, [(r.x0 + r.x1) / 2, y, (z + e) / 2], [-Math.PI / 2, 0, 0], [w / per, (e - z) / per])
  }
  if (fr.kind !== 'park') return
  const west = r.x0 < 64
  const x = west ? r.x0 + 3 : r.x1 - 3
  for (let z = r.z0 + 1.55; z < r.z1 - 1; z += 2.9) box(at(x, z), line, [5, 0.012, 0.1], [x, y + 0.012, z], undefined, false)
}

/** A shady street tree: neem and its cousins, trimmed round. */
export function tree(b: Batch, m: PlantMaterials, x: number, z: number, h = 3.6): void {
  b.tiled(m.bark, 0.09, 0.14, h * 0.62, [x, h * 0.31, z], 8, [1, 2])
  foliage(b, m, x, h * 0.78, z, [h * 0.36, h * 0.27, h * 0.36], 70, 0.95)
}
export const bush = (b: Batch, m: PlantMaterials, x: number, z: number, s = 0.55): void => foliage(b, m, x, s * 0.62, z, [s, s * 0.7, s], 18, 0.6)

/** A steel gantry across both carriageways with a blue board over each direction. */
export function gantry(b: Batch, m: AdenMats, x0: number, x1: number, z: number, text: [string, string], mid: number): void {
  for (const x of [x0, x1]) {
    box(b, m.steel, [0.32, 7, 0.32], [x, 3.5, z])
    box(b, m.concrete, [0.8, 0.5, 0.8], [x, 0.2, z])
  }
  for (const y of [6, 6.9]) box(b, m.steel, [x1 - x0, 0.16, 0.16], [(x0 + x1) / 2, y, z])
  for (let x = x0 + 1.2; x < x1 - 0.5; x += 1.5) box(b, m.steel, [0.07, 1.05, 0.07], [x, 6.45, z], [0, 0, x % 3 < 1.5 ? 0.9 : -0.9], false)
  // northbound traffic drives on the east side and reads the south face; southbound the other way round
  const boards = [[(mid + x1) / 2, 1, text[0]], [(x0 + mid) / 2, -1, text[1]]] as const
  for (const [x, s, t] of boards) {
    box(b, m.steel, [8.3, 1.36, 0.1], [x, 6.4, z + s * 0.16])
    board(b, m, 'nameSigns', nameRow(t), 8.1, 1.15, [x, 6.4, z + s * 0.22], s > 0 ? 0 : Math.PI)
  }
}

/** The public garden: tiles, lawns in a pattern, hedges, a fountain in the middle, benches, a low fence. */
export function garden(b: Batch, m: AdenMats, p: PlantMaterials, g: { rect: Rect; fountain: { x: number; z: number; r: number } }, fence: readonly Rect[], y: number): void {
  const r = g.rect
  const f = g.fountain
  const lawn = (x0: number, x1: number, z0: number, z1: number, turn = 0) => {
    b.plane(m.lawn, x1 - x0, z1 - z0, [(x0 + x1) / 2, y + 0.02, (z0 + z1) / 2], [-Math.PI / 2, turn, 0], [1, 1])
  }
  const mid = (r.x0 + r.x1) / 2
  for (const s of [-1, 1]) {
    // toward each end: two lawns with hedges, two slanting ones, a bed
    const z = (d: number) => f.z + s * d
    const band = (x0: number, x1: number, a: number, e: number) => lawn(x0, x1, Math.min(z(a), z(e)), Math.max(z(a), z(e)))
    band(r.x0 + 1.6, mid - 1.6, 21, 26.4)
    band(mid + 1.6, r.x1 - 1.6, 21, 26.4)
    band(r.x0 + 2.4, mid - 3.4, 8.6, 17.6)
    band(mid + 3.4, r.x1 - 2.4, 8.6, 17.6)
    for (const k of [-1, 1]) {
      const x = mid + k * 6.6
      const [a, c] = [Math.min(z(8.6), z(17.6)), Math.max(z(8.6), z(17.6))]
      hedgeRow(b, p, x - 3.2, x + 3.2, a, a + 0.5, y, 0.5)
      hedgeRow(b, p, x - 3.2, x + 3.2, c - 0.5, c, y, 0.5)
      tree(b, p, x, (a + c) / 2, 4.2)
      bush(b, p, x - 2.4, a + 2, 0.6)
      bush(b, p, x + 2.4, c - 2, 0.6)
    }
    b.cyl(m.white, 1.3, 1.3, 0.4, [mid, 0.16, z(19.2)], 4, [0, Math.PI / 4, 0])
    bush(b, p, mid, z(19.2), 0.95)
  }
  // the round place in the middle
  b.torus(m.white, 7.2, 0.16, [f.x, 0.02, f.z], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39
    box(b, m.trim, [1.7, 0.1, 0.5], [f.x + Math.sin(a) * 6, 0.42, f.z + Math.cos(a) * 6], [0, a, 0])
    for (const e of [-0.65, 0.65]) box(b, m.concrete, [0.14, 0.42, 0.42], [f.x + Math.sin(a) * 6 + Math.cos(a) * e, 0.19, f.z + Math.cos(a) * 6 - Math.sin(a) * e], [0, a, 0], false)
  }
  b.cyl(m.cream, f.r, f.r + 0.1, 0.62, [f.x, 0.29, f.z], 32)
  b.cyl(m.water, f.r - 0.22, f.r - 0.22, 0.02, [f.x, 0.615, f.z], 32, undefined, false)
  b.cyl(m.cream, 0.22, 0.34, 1.5, [f.x, 1.1, f.z], 14)
  b.cyl(m.cream, 1.15, 0.35, 0.34, [f.x, 1.7, f.z], 24)
  b.cyl(m.water, 1.02, 1.02, 0.02, [f.x, 1.88, f.z], 24, undefined, false)
  b.sphere(m.cream, 0.26, [f.x, 2.05, f.z], 12)
  for (const w of fence) {
    const [cx, cz] = [(w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2]
    const [sx, sz] = [w.x1 - w.x0, w.z1 - w.z0]
    box(b, m.cream, [sx, 0.5, sz], [cx, 0.21, cz])
    const long = Math.max(sx, sz)
    for (const h of [0.72, 1.06]) box(b, m.dark, sx > sz ? [long, 0.05, 0.05] : [0.05, 0.05, long], [cx, h, cz], undefined, false)
    const n = Math.max(1, Math.round(long / 0.9))
    for (let i = 0; i <= n; i++) {
      const d = -long / 2 + (i * long) / n
      box(b, i % 5 === 0 ? m.cream : m.dark, i % 5 === 0 ? [0.3, 1.2, 0.3] : [0.04, 0.72, 0.04], sx > sz ? [cx + d, i % 5 === 0 ? 0.56 : 0.76, cz] : [cx, i % 5 === 0 ? 0.56 : 0.76, cz + d], undefined, i % 5 === 0)
    }
  }
}
