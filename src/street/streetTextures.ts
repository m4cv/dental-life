// Canvas-drawn textures for the neighbourhood: building bays, shopfronts, asphalt, paving, plaster
// and the red-and-white barrier. Generated in code (no downloads), small and tiled. They follow the
// character of the satellite screenshots (sand, cream, pink and grey paint, flat roofs, many
// windows); they are not photographs of any real building.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

/** Paint colours of the buildings, sampled by eye from the screenshots. */
export const TINTS = ['#d9c7a3', '#e6d5b8', '#cdb48c', '#d8b6a6', '#bdb7ab', '#e9e2d1', '#c8a98b'] as const
/** Door colours of the lane buildings (one per paint colour, wrapping). */
export const DOORS = ['#5b3a29', '#2f4f6f', '#3d5d3f', '#6b6e72', '#7a2f2f'] as const
/** Sign colours of the shops (the last two are open shops with a lit interior). */
export const SIGNS = ['#2d5aa8', '#b8352f', '#2f8a4b', '#d98a1f', '#6b4a9a'] as const

/**
 * Every texture is drawn in the small units its author chose (128 or 256 to a side) but on a canvas several times finer, so
 * edges stay crisp when she stands next to a wall: about 512 px for the short side.
 */
export function make(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const k = Math.max(1, Math.min(4, Math.round(512 / Math.min(w, h)), Math.floor(1024 / Math.max(w, h))))
  const c = document.createElement('canvas')
  c.width = w * k
  c.height = h * k
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('2D canvas is not available')
  g.scale(k, k)
  return [c, g]
}

export function finish(c: HTMLCanvasElement): CanvasTexture {
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Tiny deterministic generator so every run draws the same speckles. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0
    return a / 4294967296
  }
}

/** Soft blotches of light and dark that wrap round the edges: walls and roads are never one flat colour. */
export function mottle(g: CanvasRenderingContext2D, w: number, h: number, seed: number, strength: number, count = 26): void {
  const r = rng(seed)
  for (let i = 0; i < count; i++) {
    const x = r() * w
    const y = r() * h
    const s = (0.08 + r() * 0.22) * w
    const dark = r() < 0.55
    const a = strength * (0.4 + r() * 0.6)
    for (const ox of [-w, 0, w]) {
      for (const oy of [-h, 0, h]) {
        if (x + ox + s < 0 || x + ox - s > w || y + oy + s < 0 || y + oy - s > h) continue
        const grad = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s)
        grad.addColorStop(0, dark ? `rgba(70,55,35,${a})` : `rgba(255,250,235,${a})`)
        grad.addColorStop(1, dark ? 'rgba(70,55,35,0)' : 'rgba(255,250,235,0)')
        g.fillStyle = grad
        g.fillRect(x + ox - s, y + oy - s, s * 2, s * 2)
      }
    }
  }
}

/** Plaster: the base colour with blotches, a fine grain, and faint streaks where rain and dust ran down. */
export function plaster(g: CanvasRenderingContext2D, w: number, h: number, color: string, seed: number): void {
  g.fillStyle = color
  g.fillRect(0, 0, w, h)
  mottle(g, w, h, seed, 0.07)
  const r = rng(seed + 1)
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(80,60,35,0.06)' : 'rgba(255,255,255,0.07)'
    const s = 0.4 + r() * 0.9
    g.fillRect(r() * w, r() * h, s, s)
  }
  for (let i = 0; i < 9; i++) {
    const x = r() * w
    const len = h * (0.25 + r() * 0.6)
    const grad = g.createLinearGradient(0, 0, 0, len)
    grad.addColorStop(0, 'rgba(75,60,40,0.10)')
    grad.addColorStop(1, 'rgba(75,60,40,0)')
    g.fillStyle = grad
    g.fillRect(x, 0, 0.8 + r() * 2.6, len)
  }
}

/** One bay (3.2 m) of one upper floor: a window, a sill, and the slab edge along the bottom. */
export function upperBayTexture(tint: number, variant: number): CanvasTexture {
  const [c, g] = make(128, 128)
  plaster(g, 128, 128, TINTS[tint % TINTS.length], 11 + tint * 7 + variant)
  // shadow under the slab above, lighter slab edge along the bottom
  g.fillStyle = 'rgba(0,0,0,0.10)'
  g.fillRect(0, 0, 128, 7)
  g.fillStyle = 'rgba(255,255,255,0.16)'
  g.fillRect(0, 118, 128, 10)
  g.fillStyle = 'rgba(0,0,0,0.12)'
  g.fillRect(0, 128 - 11, 128, 1.5)

  const wx = 38
  const wy = 24
  const ww = 52
  const wh = 64
  if (variant === 1) {
    // wooden shutters standing open on both sides of the window
    for (const [sx, dir] of [[wx - 20, 1], [wx + ww, 1]] as const) {
      g.fillStyle = '#5c4636'
      g.fillRect(sx, wy - 2, 20, wh + 4)
      g.strokeStyle = 'rgba(0,0,0,0.35)'
      g.lineWidth = 1
      for (let y = wy + 2; y < wy + wh; y += 5) {
        g.beginPath()
        g.moveTo(sx + 2, y + dir)
        g.lineTo(sx + 18, y)
        g.stroke()
      }
    }
  }
  // frame and glass
  g.fillStyle = '#efece4'
  g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6)
  const glass = g.createLinearGradient(wx, wy, wx + ww, wy + wh)
  glass.addColorStop(0, '#41566a')
  glass.addColorStop(0.5, '#2b3b4a')
  glass.addColorStop(1, '#1d2833')
  g.fillStyle = glass
  g.fillRect(wx, wy, ww, wh)
  g.fillStyle = 'rgba(255,255,255,0.16)'
  g.beginPath()
  g.moveTo(wx, wy + 40)
  g.lineTo(wx + 26, wy)
  g.lineTo(wx + 40, wy)
  g.lineTo(wx, wy + 58)
  g.closePath()
  g.fill()
  g.fillStyle = '#efece4'
  g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh)
  if (variant === 0) g.fillRect(wx, wy + wh * 0.45, ww, 3)
  // sill
  g.fillStyle = 'rgba(255,255,255,0.45)'
  g.fillRect(wx - 6, wy + wh + 3, ww + 12, 5)
  g.fillStyle = 'rgba(0,0,0,0.16)'
  g.fillRect(wx - 6, wy + wh + 8, ww + 12, 3)
  return finish(c)
}

/** One bay of a lane building's ground floor: a door, a small barred window, a dark plinth. */
export function groundBayTexture(tint: number): CanvasTexture {
  const [c, g] = make(128, 128)
  plaster(g, 128, 128, TINTS[tint % TINTS.length], 101 + tint * 13)
  g.fillStyle = 'rgba(0,0,0,0.10)'
  g.fillRect(0, 0, 128, 6)
  g.fillStyle = 'rgba(70,60,48,0.55)'
  g.fillRect(0, 112, 128, 16)
  // door
  const door = DOORS[tint % DOORS.length]
  g.fillStyle = '#efece4'
  g.fillRect(12, 38, 44, 90)
  g.fillStyle = door
  g.fillRect(15, 41, 38, 87)
  g.fillStyle = 'rgba(0,0,0,0.2)'
  g.fillRect(15, 41, 38, 3)
  g.strokeStyle = 'rgba(255,255,255,0.18)'
  g.lineWidth = 1
  g.strokeRect(21, 52, 26, 30)
  g.strokeRect(21, 88, 26, 24)
  g.fillStyle = '#d6c27a'
  g.beginPath()
  g.arc(47, 92, 2.2, 0, Math.PI * 2)
  g.fill()
  // small window with a grille
  g.fillStyle = '#efece4'
  g.fillRect(78, 46, 40, 40)
  g.fillStyle = '#26323d'
  g.fillRect(81, 49, 34, 34)
  g.strokeStyle = '#3a3a3c'
  g.lineWidth = 2
  for (let x = 87; x < 115; x += 9) {
    g.beginPath()
    g.moveTo(x, 49)
    g.lineTo(x, 83)
    g.stroke()
  }
  g.beginPath()
  g.moveTo(81, 66)
  g.lineTo(115, 66)
  g.stroke()
  return finish(c)
}

/** One bay (3.2 m × 4 m) of a shopfront on Ninety Street: a sign, then a shutter or a lit window. */
export function shopBayTexture(accent: number): CanvasTexture {
  const [c, g] = make(128, 160)
  plaster(g, 128, 160, '#e6dec9', 211 + accent)
  g.fillStyle = 'rgba(0,0,0,0.10)'
  g.fillRect(0, 0, 128, 6)
  // sign board with abstract lettering
  const sign = SIGNS[accent % SIGNS.length]
  g.fillStyle = sign
  g.fillRect(6, 10, 116, 30)
  g.fillStyle = 'rgba(255,255,255,0.88)'
  const r = rng(301 + accent * 17)
  let x = 14
  while (x < 108) {
    const w = 8 + r() * 16
    g.fillRect(x, 20, Math.min(w, 112 - x), 10)
    x += w + 5
  }
  g.fillStyle = 'rgba(0,0,0,0.25)'
  g.fillRect(6, 40, 116, 3)
  const open = accent >= 3
  if (open) {
    // an open shop: a glass front glowing warm, shelves inside
    const glow = g.createLinearGradient(0, 48, 0, 148)
    glow.addColorStop(0, '#e9c98a')
    glow.addColorStop(1, '#a97f45')
    g.fillStyle = '#5a5249'
    g.fillRect(8, 46, 112, 104)
    g.fillStyle = glow
    g.fillRect(12, 50, 104, 96)
    g.fillStyle = 'rgba(70,44,20,0.55)'
    for (const y of [74, 98, 122]) g.fillRect(12, y, 104, 3)
    for (let i = 0; i < 14; i++) {
      g.fillStyle = ['#c9423a', '#3a6fb0', '#e8e4d8', '#3a8a4a', '#e0a02f'][i % 5]
      g.fillRect(16 + (i % 7) * 14, i < 7 ? 62 : 86, 9, 11)
    }
    g.fillStyle = 'rgba(255,255,255,0.14)'
    g.fillRect(12, 50, 30, 96)
  } else {
    // a rolling shutter, closed
    const base = ['#9aa0a4', '#7e9fbf', '#7da386'][accent % 3]
    g.fillStyle = '#5a5249'
    g.fillRect(8, 46, 112, 106)
    g.fillStyle = base
    g.fillRect(11, 49, 106, 100)
    g.strokeStyle = 'rgba(0,0,0,0.22)'
    g.lineWidth = 1.5
    for (let y = 53; y < 148; y += 5) {
      g.beginPath()
      g.moveTo(11, y)
      g.lineTo(117, y)
      g.stroke()
    }
    g.fillStyle = 'rgba(0,0,0,0.28)'
    g.fillRect(60, 138, 8, 5)
  }
  g.fillStyle = 'rgba(70,60,48,0.55)'
  g.fillRect(0, 150, 128, 10)
  return finish(c)
}

/** Asphalt: grey with a dense grain, worn patches, a tar seam and hairline cracks. 4 m to a side. */
export function asphaltTexture(): CanvasTexture {
  const [c, g] = make(256, 256)
  g.fillStyle = '#6a6a6b'
  g.fillRect(0, 0, 256, 256)
  mottle(g, 256, 256, 6, 0.1, 34)
  const r = rng(5)
  for (let i = 0; i < 16000; i++) {
    const v = 60 + Math.floor(r() * 110)
    g.fillStyle = `rgba(${v},${v},${v - 3},0.32)`
    const s = 0.5 + r() * 0.9
    g.fillRect(r() * 256, r() * 256, s, s)
  }
  g.lineCap = 'round'
  const crack = (x: number, y: number, n: number, dir: number, width: number, alpha: number) => {
    g.strokeStyle = `rgba(38,36,35,${alpha})`
    g.lineWidth = width
    g.beginPath()
    g.moveTo(x, y)
    for (let i = 0; i < n; i++) {
      dir += (r() - 0.5) * 1.1
      x += Math.cos(dir) * 7
      y += Math.sin(dir) * 7
      g.lineTo(x, y)
    }
    g.stroke()
  }
  crack(40, 30, 13, 0.6, 0.8, 0.5)
  crack(170, 60, 10, 1.9, 0.6, 0.42)
  crack(110, 170, 12, 0.1, 0.7, 0.45)
  return finish(c)
}

/** Concrete paving, 2 m × 2 m in four slabs, each its own shade, with worn edges. */
export function pavingTexture(): CanvasTexture {
  const [c, g] = make(256, 256)
  const r = rng(9)
  const shades = ['#c3beb2', '#bab5a9', '#c9c4b8', '#beb8aa']
  shades.forEach((s, i) => {
    g.fillStyle = s
    g.fillRect((i % 2) * 128, Math.floor(i / 2) * 128, 128, 128)
  })
  mottle(g, 256, 256, 17, 0.08, 30)
  for (let i = 0; i < 7000; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(80,70,55,0.12)' : 'rgba(255,255,255,0.12)'
    const s = 0.5 + r() * 1.1
    g.fillRect(r() * 256, r() * 256, s, s)
  }
  for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) {
    g.strokeStyle = 'rgba(255,255,255,0.22)'
    g.lineWidth = 1.2
    g.strokeRect(x + 2.6, y + 2.6, 122.8, 122.8)
    g.strokeStyle = 'rgba(72,64,54,0.75)'
    g.lineWidth = 2.6
    g.strokeRect(x, y, 128, 128)
  }
  return finish(c)
}

/** Plaster of the yard wall: cream, a darker band at the foot and a thin cap line. */
export function wallTexture(): CanvasTexture {
  const [c, g] = make(128, 128)
  plaster(g, 128, 128, '#e4dac3', 41)
  g.fillStyle = 'rgba(90,76,58,0.38)'
  g.fillRect(0, 100, 128, 28)
  g.fillStyle = 'rgba(255,255,255,0.22)'
  g.fillRect(0, 0, 128, 5)
  return finish(c)
}

/** Red and white diagonal stripes of a road-works barrier. */
export function barrierTexture(): CanvasTexture {
  const [c, g] = make(128, 128)
  g.fillStyle = '#f1efe9'
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = '#c8322b'
  for (let k = -2; k < 4; k++) {
    g.beginPath()
    g.moveTo(k * 64, 128)
    g.lineTo(k * 64 + 32, 128)
    g.lineTo(k * 64 + 32 + 128, 0)
    g.lineTo(k * 64 + 128, 0)
    g.closePath()
    g.fill()
  }
  return finish(c)
}
