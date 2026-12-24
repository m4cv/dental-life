// What makes a drawn texture or a plain colour look like a material: relief (a normal map worked out from the drawing itself),
// shine where there is glass, and a faint unevenness in the world so that no wall or floor is one flat colour.
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, RepeatWrapping, RGBAFormat, Vector2, type Material, type Texture } from 'three'

export interface Relief {
  /** How deep the drawing is carved (1 = window frames and joints read clearly). */
  depth?: number
  /** Roughness of the surface, and of anything glassy (blue-grey) in the drawing. */
  roughness?: number
  glass?: number
}

const SIDE = 256

/** Reads the drawing back at 256 px and returns a normal map and a roughness map for it. */
export function reliefMaps(map: Texture, { depth = 1, roughness = 0.95, glass = 0.12 }: Relief = {}): { normalMap: CanvasTexture; roughnessMap: CanvasTexture } {
  const src = map.image as HTMLCanvasElement
  const w = Math.max(64, Math.min(SIDE, src.width))
  const h = Math.max(64, Math.min(SIDE, src.height))
  const canvas = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) throw new Error('2D canvas is not available')
    return [c, g]
  }
  const [nc, ng] = canvas()
  const [rc, rg] = canvas()
  ng.drawImage(src, 0, 0, w, h)
  const px = ng.getImageData(0, 0, w, h)
  const d = px.data
  const lum = new Float32Array(w * h)
  const rough = rg.createImageData(w, h)
  for (let i = 0; i < w * h; i++) {
    const r = d[i * 4]
    const g = d[i * 4 + 1]
    const b = d[i * 4 + 2]
    lum[i] = (r * 0.3 + g * 0.55 + b * 0.15) / 255
    const glassy = Math.min(1, Math.max(0, (b - r - 14) / 14)) * (g >= r - 6 ? 1 : 0)
    const v = Math.round(255 * (roughness + (glass - roughness) * glassy + (0.5 - lum[i]) * 0.06))
    rough.data[i * 4] = 0
    rough.data[i * 4 + 1] = Math.max(8, Math.min(255, v))
    rough.data[i * 4 + 2] = 0
    rough.data[i * 4 + 3] = 255
  }
  const at = (x: number, y: number) => lum[((y + h) % h) * w + ((x + w) % w)]
  const out = ng.createImageData(w, h)
  const k = 2.2 * depth
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * k
      const dy = (at(x, y + 1) - at(x, y - 1)) * k
      const l = 1 / Math.hypot(dx, dy, 1)
      const o = (y * w + x) * 4
      out.data[o] = (dx * l * 0.5 + 0.5) * 255
      out.data[o + 1] = (dy * l * 0.5 + 0.5) * 255
      out.data[o + 2] = (l * 0.5 + 0.5) * 255
      out.data[o + 3] = 255
    }
  }
  ng.putImageData(out, 0, 0)
  rg.putImageData(rough, 0, 0)
  const finish = (c: HTMLCanvasElement) => {
    const t = new CanvasTexture(c)
    t.wrapS = map.wrapS
    t.wrapT = map.wrapT
    t.colorSpace = NoColorSpace
    t.anisotropy = 4
    return t
  }
  return { normalMap: finish(nc), roughnessMap: finish(rc) }
}

/** A material for a drawn texture, with relief and shine. */
export function surfaced(map: Texture, relief: Relief = {}, color = '#ffffff'): MeshStandardMaterial {
  const maps = reliefMaps(map, relief)
  return new MeshStandardMaterial({ map, color, roughness: 1, ...maps, normalScale: new Vector2(1, 1) })
}

// ---------------------------------------------------------------------------------------------

let noise: DataTexture | null = null
/** A small wrapping cloud pattern, shared by every material. */
function noiseTexture(): DataTexture {
  if (noise) return noise
  const n = 128
  const data = new Uint8Array(n * n * 4)
  let s = 77
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
  const layer = (cells: number) => {
    const g = new Float32Array(cells * cells).map(rnd)
    return (x: number, y: number) => {
      const fx = (x / n) * cells
      const fy = (y / n) * cells
      const x0 = Math.floor(fx)
      const y0 = Math.floor(fy)
      const u = fx - x0
      const v = fy - y0
      const a = u * u * (3 - 2 * u)
      const b = v * v * (3 - 2 * v)
      const q = (i: number, j: number) => g[((y0 + j) % cells) * cells + ((x0 + i) % cells)]
      return (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b
    }
  }
  const L = [layer(4), layer(9), layer(21), layer(47)]
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = L[0](x, y) * 0.4 + L[1](x, y) * 0.3 + L[2](x, y) * 0.2 + L[3](x, y) * 0.1
      const o = (y * n + x) * 4
      data[o] = data[o + 1] = data[o + 2] = Math.round(Math.min(1, Math.max(0, (v - 0.5) * 1.9 + 0.5)) * 255)
      data[o + 3] = 255
    }
  }
  noise = new DataTexture(data, n, n, RGBAFormat)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = LinearFilter
  noise.minFilter = LinearMipmapLinearFilter
  noise.generateMipmaps = true
  noise.needsUpdate = true
  return noise
}

const done = new WeakSet<Material>()

/** Adds the faint large-scale unevenness (colour ±6 %, a little in the shine) to a material of the world. Two texture reads. */
export function uneven(material: Material): void {
  if (done.has(material) || !(material instanceof MeshStandardMaterial) || material.transparent) return
  done.add(material)
  material.onBeforeCompile = (shader) => {
    shader.uniforms.unevenMap = { value: noiseTexture() }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vUnevenPos;\nvarying vec3 vUnevenNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUnevenPos = (modelMatrix * vec4(position, 1.0)).xyz;\nvUnevenNormal = abs(mat3(modelMatrix) * normal);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D unevenMap;\nvarying vec3 vUnevenPos;\nvarying vec3 vUnevenNormal;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
vec2 unevenUv = vUnevenNormal.y > 0.6 ? vUnevenPos.xz : (vUnevenNormal.x > vUnevenNormal.z ? vUnevenPos.zy : vUnevenPos.xy);
float unevenA = texture2D(unevenMap, unevenUv * 0.071).r - 0.5;
float unevenB = texture2D(unevenMap, unevenUv * 0.43 + 0.37).r - 0.5;
diffuseColor.rgb *= 1.0 + unevenA * 0.13 + unevenB * 0.07;
// where a wall or a leg meets the floor less light arrives (the university's floor is 45 cm up)
float unevenFloor = (vUnevenPos.x < -137.5 && vUnevenPos.x > -198.5 && vUnevenPos.z < -477.9) ? 0.45 : 0.0;
float unevenFoot = 1.0 - smoothstep(0.0, 0.55, vUnevenPos.y - unevenFloor);
diffuseColor.rgb *= 1.0 - 0.34 * unevenFoot * unevenFoot * step(vUnevenNormal.y, 0.6);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + unevenB * 0.16, 0.04, 1.0);')
  }
  material.customProgramCacheKey = () => 'uneven'
}

let contactMap: CanvasTexture | null = null
/** The soft dark patch where something stands on the floor: a cheap stand-in for the light it keeps away. */
export function contactMaterial(opacity = 0.5): MeshBasicMaterial {
  if (!contactMap) {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')
    if (!g) throw new Error('2D canvas is not available')
    const img = g.createImageData(64, 64)
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        // a rounded square that fades out toward its edge
        const u = Math.abs((x + 0.5) / 32 - 1)
        const v = Math.abs((y + 0.5) / 32 - 1)
        const d = (u ** 3 + v ** 3) ** (1 / 3)
        const t = Math.min(1, Math.max(0, (1 - d) / 0.62))
        img.data[(y * 64 + x) * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t))
      }
    }
    g.putImageData(img, 0, 0)
    contactMap = new CanvasTexture(c)
  }
  return new MeshBasicMaterial({ map: contactMap, color: '#000000', transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
}
