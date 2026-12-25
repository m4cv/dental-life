// The sky of Aden on a clear morning: a panorama drawn in code (no download), used as the background and, filtered by
// three.js, as the light that comes from every side (reflections in glass, metal and paint, soft fill in the shadows).
import type { SkyId } from './daytime'
import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three'

/** Colour at the horizon: the fog has the same one, so the far end of a street melts into the sky. */
export const HORIZON = '#dfe6e6'

/** Zenith, middle, horizon, ground, the glow round the sun (or the moon), and the clouds. */
const LOOKS: Record<SkyId, string[]> = {
  day: ['#2f74c4', '#79b0e2', HORIZON, '#b7a88a', '#fff0cf', '#fffdf9'],
  gold: ['#35548c', '#b98f98', '#f3b27c', '#8a6a4e', '#ffd9a0', '#ffc9a4'],
  night: ['#070b18', '#101a33', '#26304a', '#15161c', '#dfe8ff', '#2c3650'],
}

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Value noise that wraps round in x. */
function lattice(px: number, py: number, seed: number): (x: number, y: number) => number {
  const n = new Float32Array(px * py)
  let s = seed
  for (let i = 0; i < n.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    n[i] = s / 4294967296
  }
  return (x, y) => {
    const fx = ((x % 1) + 1) % 1
    const gx = fx * px
    const gy = Math.min(Math.max(y, 0), 0.9999) * (py - 1)
    const x0 = Math.floor(gx)
    const y0 = Math.floor(gy)
    const u = gx - x0
    const v = gy - y0
    const su = u * u * (3 - 2 * u)
    const sv = v * v * (3 - 2 * v)
    const a = n[y0 * px + (x0 % px)]
    const b = n[y0 * px + ((x0 + 1) % px)]
    const c = n[Math.min(y0 + 1, py - 1) * px + (x0 % px)]
    const d = n[Math.min(y0 + 1, py - 1) * px + ((x0 + 1) % px)]
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv
  }
}

/**
 * `sun` is the direction of the sun (it does not need to be a unit vector). `light` gives the version that lights the world: paler
 * and warmer than what the eye sees, because in a town most of the light in the shadows has bounced off sand and pale walls.
 */
export function skyTexture(sun: readonly [number, number, number], w = 1024, light = false, id: SkyId = 'day'): CanvasTexture {
  const look = LOOKS[id]
  const h = w / 2
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (!g) throw new Error('2D canvas is not available')
  const img = g.createImageData(w, h)
  const len = Math.hypot(...sun)
  const sd = sun.map((v) => v / len)
  const [top, mid, low, ground, warm, cloud] = look.map(hex)
  const night = id === 'night'
  const oct = [lattice(14, 14, 3), lattice(30, 28, 5), lattice(64, 60, 7), lattice(130, 120, 11), lattice(260, 240, 13)]
  for (let y = 0; y < h; y++) {
    const lat = (0.5 - (y + 0.5) / h) * Math.PI
    const sy = Math.sin(lat)
    const cy = Math.cos(lat)
    for (let x = 0; x < w; x++) {
      const lon = ((x + 0.5) / w - 0.5) * Math.PI * 2
      // three.js: u = atan2(z, x) / 2π + 0.5
      const dx = Math.cos(lon) * cy
      const dz = Math.sin(lon) * cy
      let col: number[]
      const toSun = dx * sd[0] + sy * sd[1] + dz * sd[2]
      if (sy >= 0) {
        col = sy < 0.28 ? mix(low, mid, smooth(0, 0.28, sy)) : mix(mid, top, smooth(0.28, 0.95, sy))
        const glow = Math.pow(clamp01(toSun), 14) * 0.5 + Math.pow(clamp01(toSun), 300) * 0.9
        col = mix(col, warm, clamp01(glow))
        // thin fair-weather clouds, stretched toward the horizon
        const u = x / w
        const v = Math.pow(clamp01(sy), 0.6)
        const n = oct[0](u, v) * 0.42 + oct[1](u, v) * 0.27 + oct[2](u, v) * 0.16 + oct[3](u, v) * 0.1 + oct[4](u, v) * 0.05
        const cover = smooth(0.53, 0.74, n) * smooth(0.015, 0.12, sy) * (1 - smooth(0.7, 1, sy))
        const lit = clamp01(0.86 + 0.14 * toSun + (oct[2](u, v + 0.02) - oct[2](u, v)) * 0.5)
        col = mix(col, cloud.map((v) => v * lit), cover * (night ? 0.35 : 0.82))
        // stars, away from the horizon and the clouds
        if (night && !light && sy > 0.08) {
          const s = Math.imul((x * 73856093) ^ (y * 19349663), 83492791) >>> 0
          if (s % 997 < 2) col = mix(col, [235, 240, 255], (1 - cover) * (0.35 + (s % 13) / 20))
        }
      } else {
        col = mix(low, ground, smooth(0, 0.12, -sy))
      }
      if (light) {
        const grey = col[0] * 0.3 + col[1] * 0.55 + col[2] * 0.15
        col = mix(col, [grey * 1.02, grey * 0.985, grey * 0.94], night ? 0.3 : 0.74)
      }
      const o = (y * w + x) * 4
      img.data[o] = col[0]
      img.data[o + 1] = col[1]
      img.data[o + 2] = col[2]
      img.data[o + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  const t = new CanvasTexture(c)
  t.mapping = EquirectangularReflectionMapping
  t.colorSpace = SRGBColorSpace
  return t
}
