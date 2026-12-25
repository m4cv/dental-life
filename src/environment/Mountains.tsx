import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial } from 'three'
import { daylight } from './daytime'

/** Where the peaks stand, in degrees (0 = north, 90 = east): Shamsan over Crater in the south-east, Little Aden in the west. */
const RANGES = [
  { from: 112, to: 190, high: 7.2, seed: 3 },
  { from: 236, to: 306, high: 8.6, seed: 8 },
] as const
const R = 150

function ridge(seed: number, t: number): number {
  let h = 0
  let a = 1
  let f = 2.3
  for (let i = 0; i < 6; i++) {
    h += a * (1 - Math.abs(Math.sin((t * f + seed * 1.7 + i * 0.9) * Math.PI)))
    a *= 0.52
    f *= 2.07
  }
  return h / 2.05
}

/** The bare volcanic mountains round Aden: two dark ridges in the haze that stay on the horizon wherever she goes. */
export function Mountains({ minutes }: { minutes: () => number }) {
  const mesh = useRef<Mesh>(null)
  const { geometry, material } = useMemo(() => {
    const p: number[] = []
    const c: number[] = []
    for (const m of RANGES) {
      const n = 150
      const top = (i: number) => {
        const t = i / n
        return Math.max(0.1, Math.sin(t * Math.PI) ** 0.7 * (0.35 + 0.65 * ridge(m.seed, t)) * m.high)
      }
      for (let i = 0; i < n; i++) {
        const at = (k: number, h: number) => {
          const a = ((m.from + ((m.to - m.from) * k) / n) * Math.PI) / 180
          return [Math.sin(a) * R, Math.tan((h * Math.PI) / 180) * R, -Math.cos(a) * R]
        }
        const [a, b, d, e] = [at(i, -2), at(i + 1, -2), at(i + 1, top(i + 1)), at(i, top(i))]
        p.push(...a, ...b, ...d, ...a, ...d, ...e)
        // the foot melts into the haze, slopes that look at the morning sun are lighter
        const lit = 0.86 + 0.5 * Math.max(-0.25, Math.min(0.3, (top(i) - top(i + 1)) * 0.9))
        for (const k of [0.15, 0.15, 1, 0.15, 1, 1]) c.push(k, lit, 0)
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
    g.setAttribute('tone', new BufferAttribute(new Float32Array(c), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(c.length), 3))
    return { geometry: g, material: new MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: DoubleSide }) }
  }, [])
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])
  const last = useRef('')
  useFrame(({ camera }) => {
    if (!mesh.current) return
    mesh.current.position.set(camera.position.x, 0, camera.position.z)
    const d = daylight(minutes())
    if (d.fog === last.current) return
    last.current = d.fog
    const haze = new Color(d.fog)
    const rock = new Color('#7b6b60').lerp(new Color('#10131c'), Math.min(1, d.lamps))
    const tone = geometry.getAttribute('tone')
    const col = geometry.getAttribute('color')
    const q = new Color()
    for (let i = 0; i < tone.count; i++) {
      q.copy(rock).multiplyScalar(tone.getY(i))
      q.lerp(haze, 1 - 0.55 * tone.getX(i))
      col.setXYZ(i, q.r, q.g, q.b)
    }
    col.needsUpdate = true
  })
  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={-5} frustumCulled={false} />
}
