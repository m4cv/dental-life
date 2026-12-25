// The three shops on Ninety Street, the kiosk in the courtyard and the things that stand in front of them, built in code (Stage 12).
import { CanvasTexture, DoubleSide, Group, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { glows } from '../environment/glow.ts'
import { Batch, disposeGroup } from '../home/sceneBuilder.ts'
import { FLOOR_Y } from '../university/uniLayout.ts'
import { KIOSK, STREET_SHOPS } from './places.ts'

const std = (color: string, roughness = 0.8, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness })

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (!g) throw new Error('2D canvas is not available')
  draw(g)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}
/** A picture that shines a little by day and brightly at night. */
const lit = (map: CanvasTexture, day: number, night: number) => glows(new MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, roughness: 0.6 }), day, night)

const signBoard = (en: string, ar: string, color: string) =>
  canvas(1024, 192, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 192)
    grad.addColorStop(0, color)
    grad.addColorStop(1, '#0d1014')
    g.fillStyle = color
    g.fillRect(0, 0, 1024, 192)
    g.globalAlpha = 0.35
    g.fillStyle = grad
    g.fillRect(0, 0, 1024, 192)
    g.globalAlpha = 1
    g.strokeStyle = '#f3d58a'
    g.lineWidth = 8
    g.strokeRect(12, 12, 1000, 168)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold 74px "Segoe UI",Tahoma,Arial,sans-serif'
    g.fillText(ar, 760, 98)
    g.font = 'bold 56px "Segoe UI",Arial,sans-serif'
    g.fillText(en, 290, 98, 500)
  })

/** What is seen through the glass: shelves with goods, a warm light from above. */
const window_ = (kind: string) =>
  canvas(512, 256, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 256)
    l.addColorStop(0, '#fbe3b4')
    l.addColorStop(1, '#a9793f')
    g.fillStyle = l
    g.fillRect(0, 0, 512, 256)
    let s = 11
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647
    const tones = kind === 'books' ? ['#7a2e2e', '#28508f', '#2f6b4a', '#c8a24a', '#5a3b70', '#d9d2c0'] : kind === 'cafe' ? ['#f2ede2', '#7a4a24', '#c9a06a', '#3d2a1c'] : ['#c9423a', '#3a6fb0', '#e8e4d8', '#3a8a4a', '#e0a02f', '#f08a24']
    for (const y of [70, 132, 194, 250]) {
      let x = 6
      while (x < 500) {
        const w = kind === 'books' ? 7 + r() * 9 : 14 + r() * 16
        const h = kind === 'books' ? 34 + r() * 16 : 22 + r() * 26
        g.fillStyle = tones[Math.floor(r() * tones.length)]
        g.fillRect(x, y - h, w - 2, h)
        g.fillStyle = 'rgba(255,255,255,0.25)'
        g.fillRect(x + 1, y - h + 3, 2, h - 6)
        x += w
      }
      g.fillStyle = '#6b4526'
      g.fillRect(0, y, 512, 6)
    }
    const shine = g.createLinearGradient(0, 0, 512, 256)
    shine.addColorStop(0.3, 'rgba(255,255,255,0)')
    shine.addColorStop(0.42, 'rgba(255,255,255,0.22)')
    shine.addColorStop(0.5, 'rgba(255,255,255,0)')
    g.fillStyle = shine
    g.fillRect(0, 0, 512, 256)
  })

const stripes = (a: string) =>
  canvas(256, 64, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#f4efe4' : a
      g.fillRect(i * 32, 0, 32, 64)
    }
  })

export function buildPlaces(): { group: Group; dispose: () => void } {
  const b = new Batch()
  const wood = std('#6b4526', 0.6)
  const dark = std('#2b2622', 0.5)
  const steel = std('#b9bec2', 0.35, 0.8)
  const white = std('#ece8df', 0.7)
  const EAST = Math.PI / 2
  for (const s of STREET_SHOPS) {
    const x = 64
    const front = lit(window_(s.id), 0.15, 0.8)
    // a frame round the glass, a door in the middle
    b.box(dark, [0.1, 2.75, s.w], [x + 0.05, 1.45, s.z])
    for (const k of [-1, 1]) b.plane(front, s.w / 2 - 0.85, 2.2, [x + 0.115, 1.5, s.z + k * (s.w / 4 + 0.28)], [0, EAST, 0])
    b.box(wood, [0.06, 2.35, 1.0], [x + 0.12, 1.2, s.z])
    b.plane(front, 0.72, 1.5, [x + 0.156, 1.4, s.z], [0, EAST, 0], [0.3, 0.7])
    b.sphere(steel, 0.035, [x + 0.19, 1.1, s.z + 0.38], 10)
    b.plane(lit(signBoard(s.sign, s.arabic, s.color), 0.1, 0.9), s.w, s.w * 0.1875, [x + 0.17, 3.45, s.z], [0, EAST, 0])
    // the awning
    const cloth = new MeshStandardMaterial({ map: stripes(s.color), roughness: 0.9, side: DoubleSide })
    b.plane(cloth, s.w, 1.5, [x + 0.78, 2.72, s.z], [-Math.PI / 2 + 0.32, 0, EAST], [Math.round(s.w / 2.4), 1], true)
    for (const k of [-1, 1]) b.cyl(steel, 0.02, 0.02, 1.45, [x + 0.75, 2.62, s.z + k * (s.w / 2 - 0.1)], 6, [0, 0, Math.PI / 2 - 0.3], false)
    const at = (dz: number) => s.z + dz
    if (s.id === 'market') {
      // crates of fruit on a stepped stand
      const tones = ['#e0952a', '#c9342c', '#6da33a', '#e9c832', '#7b3f8c', '#d96a2c']
      for (let i = 0; i < 6; i++) {
        const z = at(-2.7 + (i % 3) * 0.72)
        const y = i < 3 ? 0.42 : 0.72
        const cxx = i < 3 ? x + 0.95 : x + 0.5
        b.box(wood, [0.44, 0.18, 0.66], [cxx, y, z])
        const fruit = std(tones[i], 0.45)
        for (let k = 0; k < 15; k++) b.sphere(fruit, 0.062, [cxx - 0.14 + (k % 3) * 0.14, y + 0.13 + (k % 2) * 0.02, z - 0.25 + Math.floor(k / 3) * 0.125], 8, undefined, false)
      }
      b.box(wood, [0.95, 0.32, 2.1], [x + 0.7, 0.16, at(-1.98)])
      // a fridge with drinks
      b.box(std('#c22d2d', 0.4), [0.6, 1.8, 0.7], [x + 0.45, 0.9, at(2.5)])
      b.plane(front, 0.58, 1.4, [x + 0.756, 1.0, at(2.5)], [0, EAST, 0], [0.35, 1])
    } else if (s.id === 'cafe') {
      for (const dz of [-2.1, 2.1]) {
        b.cyl(wood, 0.36, 0.36, 0.04, [x + 1.15, 0.74, at(dz)], 24)
        b.cyl(steel, 0.03, 0.03, 0.72, [x + 1.15, 0.37, at(dz)], 10)
        b.cyl(steel, 0.22, 0.24, 0.03, [x + 1.15, 0.015, at(dz)], 18)
        for (const k of [-1, 1]) {
          b.cushion(wood, [0.4, 0.05, 0.4], [x + 1.15, 0.45, at(dz + k * 0.62)], 0.02)
          b.cushion(wood, [0.4, 0.42, 0.04], [x + 1.15, 0.72, at(dz + k * 0.81)], 0.02)
          for (const q of [-0.17, 0.17]) for (const w of [-0.17, 0.17]) b.cyl(dark, 0.014, 0.014, 0.44, [x + 1.15 + q, 0.22, at(dz + k * 0.62 + w)], 6)
          b.cyl(white, 0.04, 0.032, 0.09, [x + 1.15 + k * 0.13, 0.805, at(dz + 0.05)], 14, undefined, false)
        }
      }
    } else {
      // a rack of magazines beside the door
      b.box(wood, [0.36, 1.5, 1.7], [x + 0.36, 0.75, at(1.9)])
      const cover = ['#b33a3a', '#2f6fb0', '#d9a72f', '#3a8a5a', '#8a4a9c', '#e8e2d2']
      for (let i = 0; i < 15; i++) b.box(std(cover[(i * 5) % 6], 0.5), [0.02, 0.34, 0.26], [x + 0.56, 0.42 + Math.floor(i / 5) * 0.45, at(1.27 + (i % 5) * 0.315)], [0, 0, -0.14], false)
    }
  }

  // the kiosk under the west canopy
  const kx = (KIOSK.x0 + KIOSK.x1) / 2
  const kz = (KIOSK.z0 + KIOSK.z1) / 2
  const kw = KIOSK.x1 - KIOSK.x0
  b.box(std('#2f7d86', 0.6), [kw, KIOSK.h - 0.05, 0.6], [kx, FLOOR_Y + (KIOSK.h - 0.05) / 2, kz])
  b.box(white, [kw + 0.1, 0.05, 0.7], [kx, FLOOR_Y + KIOSK.h - 0.025, kz])
  b.plane(lit(signBoard('Kiosk', 'بوفية', '#2f7d86'), 0.1, 0.8), 2.4, 0.45, [kx, FLOOR_Y + 2.75, kz + 0.42], [0, 0, 0])
  b.box(std('#d9dde0', 0.3), [0.7, 1.75, 0.6], [KIOSK.x0 + 0.4, FLOOR_Y + 0.875, kz - 1.15])
  b.plane(lit(window_('market'), 0.2, 0.7), 0.6, 1.35, [KIOSK.x0 + 0.4, FLOOR_Y + 0.95, kz - 0.846], [0, 0, 0], [0.35, 1])
  for (let i = 0; i < 5; i++) b.cyl(std(['#f08a24', '#e9c832', '#6da33a', '#c9423a', '#f2ede2'][i], 0.4), 0.045, 0.045, 0.19, [kx + 0.3 + i * 0.13, FLOOR_Y + KIOSK.h + 0.095, kz - 0.12], 12, undefined, false)
  b.cushion(std('#d9a860', 0.8), [0.34, 0.09, 0.2], [kx - 0.75, FLOOR_Y + KIOSK.h + 0.07, kz], 0.04)
  b.cushion(std('#d9a860', 0.8), [0.34, 0.09, 0.2], [kx - 0.72, FLOOR_Y + KIOSK.h + 0.155, kz], 0.04, [0, 0.3, 0])
  const group = b.build()
  return { group, dispose: () => disposeGroup(group) }
}
