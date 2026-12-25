import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Bone, type MeshStandardMaterial, type Object3D, type SkinnedMesh } from 'three'
import { useLoader } from '@react-three/fiber'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { play } from '@/audio/sound'
import { advancePhase, createPose, solvePose } from '@/character/animations/pose'
import { applyPose, type PoseHands } from '@/character/PlayerCharacter'
import type { CharacterModel } from '@/character/model'
import type { Collider } from '@/controls/movement'
import { usePeople } from '@/npcs/people'
import { useDriveStore } from '@/state/useDriveStore'
import { usePerf } from '@/state/usePerf'
import { usePlayerStore } from '@/state/usePlayerStore'
import { CAR_PAINT, buildCar } from '@/vehicle/buildCar'
import { insideHome } from '@/street/streetLayout'
import { campusZoneAt, insideBuilding } from '@/university/uniLayout'
import { rigOrder } from '@/world/rigOrder'
import { driveCars, makeCars, makeWalkers, walk, type Mover, type Obstacle, type Walker } from './traffic'

/** ?traffic=off: empty streets, for the tests that drive. */
const OFF = new URLSearchParams(window.location.search).get('traffic') === 'off'
const PAINTS = ['#e9e7e1', '#a8322c', '#2f4a6d', '#d9c9a0', '#5b6066', '#f2f2f0', '#1f2226', '#3f6b52', '#c98a2b']
const WALKERS_URL = `${import.meta.env.BASE_URL}assets/npcs/walkers.glb`
/** Farther than this nothing of them is drawn. */
const SEE_CAR = 95
const SEE_WALKER = 48

/** Where the other cars and walkers are now, for whoever may bump into them. */
let cars: Mover[] = []
let walkers: Walker[] = []
export function movingColliders(x: number, z: number, reach: number): Collider[] {
  const out: Collider[] = []
  for (const c of cars) {
    if (Math.abs(c.x - x) > reach + 3 || Math.abs(c.z - z) > reach + 3) continue
    for (const k of [-1.1, -0.35, 0.35, 1.1]) out.push({ kind: 'circle', x: c.x + Math.sin(c.heading) * k, z: c.z + Math.cos(c.heading) * k, r: 0.82, height: 1.5 })
  }
  for (const w of walkers) if (Math.abs(w.x - x) < reach && Math.abs(w.z - z) < reach) out.push({ kind: 'circle', x: w.x, z: w.z, r: 0.28, height: w.y + 1.7 })
  return out
}

let beamMap: CanvasTexture | null = null
/** The pool of light in front of a car at night: a soft picture on the road, no real lamp. */
export function makeBeam(): Mesh {
  if (!beamMap) {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 128
    const g = c.getContext('2d')
    if (g) {
      for (const x of [22, 42]) {
        g.save()
        g.translate(x, 72)
        g.scale(1, 2.5)
        const r = g.createRadialGradient(0, 8, 1, 0, 0, 21)
        r.addColorStop(0, 'rgba(255,236,190,0.5)')
        r.addColorStop(0.5, 'rgba(255,236,190,0.18)')
        r.addColorStop(1, 'rgba(255,236,190,0)')
        g.fillStyle = r
        g.fillRect(-22, -22, 44, 44)
        g.restore()
      }
    }
    beamMap = new CanvasTexture(c)
  }
  const m = new Mesh(new PlaneGeometry(5, 11), new MeshBasicMaterial({ map: beamMap, transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))
  m.rotation.set(-Math.PI / 2, 0, Math.PI)
  m.position.set(0, 0.03, 7)
  return m
}

function Cars({ night, near }: { night: () => number; near: { current: number } }) {
  const people = usePeople()
  const model = useMemo(() => buildCar(), [])
  const all = useMemo(() => {
    cars = makeCars()
    const driver = people.get('p5-sit')
    return cars.map((m, i) => {
      const g = model.group.clone(true)
      const paint = new Color(CAR_PAINT)
      let own: MeshStandardMaterial | null = null
      g.traverse((o) => {
        const mesh = o as Mesh
        const mat = mesh.material as MeshStandardMaterial | undefined
        if (!mesh.isMesh || !mat?.color?.equals(paint)) return
        own ??= mat.clone()
        own.color.set(PAINTS[i % PAINTS.length])
        mesh.material = own
      })
      if (driver) {
        const d = new Mesh(driver.geometry, driver.material)
        d.scale.setScalar(driver.scale * 0.9)
        d.position.set(0.38, 0.24, -0.22)
        g.add(d)
      }
      const beam = makeBeam()
      g.add(beam)
      return { g, m, own: own as MeshStandardMaterial | null, beam, wheels: g.children.slice(1, 5).map((w) => w.children[0]) }
    })
  }, [model, people])
  useEffect(() => () => {
    cars = []
    all.forEach((a) => {
      a.own?.dispose()
      a.beam.geometry.dispose()
      ;(a.beam.material as MeshBasicMaterial).dispose()
    })
    model.dispose()
  }, [all, model])
  const st = useRef({ still: 0, horn: 0, lx: 0, lz: 0 })

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1)
    const p = usePlayerStore.getState()
    const { driving } = useDriveStore.getState()
    const mine = rigOrder.car
    const s = st.current
    s.still = Math.hypot(mine.x - s.lx, mine.z - s.lz) < 0.01 ? s.still + dt : 0
    s.lx = mine.x
    s.lz = mine.z
    const parked = !driving || s.still > 6
    const things: Obstacle[] = [-1, 0, 1].map((k) => ({ x: mine.x + Math.sin(mine.heading) * k, z: mine.z + Math.cos(mine.heading) * k, r: 0.85, parked }))
    if (!driving) things.push({ x: p.x, z: p.z, r: 0.4 })
    driveCars(cars, things, dt)
    let best = Infinity
    // nothing of the street is seen from inside a building
    const under = insideHome(p.x, p.z) || insideBuilding(p.x, p.z)
    s.horn = Math.max(0, s.horn - dt)
    const lamps = night()
    for (const a of all) {
      const { m } = a
      const d = Math.hypot(m.x - camera.position.x, m.z - camera.position.z)
      best = Math.min(best, d)
      a.g.visible = d < SEE_CAR && !under
      if (!a.g.visible) continue
      a.g.position.set(m.x, 0, m.z)
      a.g.rotation.y = m.heading
      for (const w of a.wheels) w.rotation.x = m.s / 0.29
      a.beam.visible = lamps > 0.05
      ;(a.beam.material as MeshBasicMaterial).opacity = lamps
      if (m.waited > 2.2 && d < 25 && s.horn === 0) {
        s.horn = 9
        play('horn', 0.7)
      }
    }
    near.current = Math.max(0, 1 - best / 38)
  })
  return <>{all.map((a, i) => <primitive key={i} object={a.g} />)}</>
}

const HANDS: PoseHands = { palm: 0, curlL: 0.25, curlR: 0.25, inL: 0, inR: 0 }

function Walkers() {
  const gltf: GLTF = useLoader(GLTFLoader, WALKERS_URL)
  const all = useMemo(() => {
    walkers = makeWalkers()
    return walkers.map((w, i) => {
      const scene = clone(gltf.scene)
      const root = new Group()
      const bones = new Map<string, Bone>()
      let mesh: SkinnedMesh | null = null
      for (const o of [...scene.children] as Object3D[]) {
        if (o.name !== w.look && !o.name.startsWith(`${w.look}_`)) continue
        root.add(o)
        o.traverse((q) => {
          if (q.name.startsWith(`${w.look}_`)) bones.set(q.name.slice(w.look.length + 1), q as Bone)
        })
        if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh
      }
      const face = mesh as SkinnedMesh | null
      if (face) {
        face.frustumCulled = false
        face.receiveShadow = true
      }
      const none = { rotation: { set: () => undefined }, position: { set: () => undefined } } as unknown as Bone
      const model = { bone: (n: string) => bones.get(n) ?? none, hipY: bones.get('hips')?.position.y ?? 0.85, face: { morphTargetInfluences: undefined } } as unknown as CharacterModel
      root.scale.setScalar(w.look === 'man' ? 1.02 : 0.98 + 0.01 * (i % 4))
      return { w, root, model, face, pose: createPose(), phase: i, time: i * 3.7 }
    })
  }, [gltf])
  useEffect(() => () => void (walkers = []), [])
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1)
    const p = usePlayerStore.getState()
    walk(walkers, p, dt)
    // the people of the campus are drawn on the campus (not from the clinic, behind its wall), those of the street outdoors
    const zone = campusZoneAt(p.x, p.z)
    const campus = zone !== null && zone !== 'clinic'
    const street = zone === null && !insideHome(p.x, p.z)
    for (const a of all) {
      const d = Math.hypot(a.w.x - camera.position.x, a.w.z - camera.position.z)
      a.root.visible = d < SEE_WALKER && (a.w.y > 0 ? campus : street)
      if (!a.root.visible) continue
      a.root.position.set(a.w.x, a.w.y, a.w.z)
      a.root.rotation.y = a.w.heading
      if (a.face) a.face.castShadow = d < 14
      a.time += dt
      a.phase = advancePhase(a.phase, a.w.v, dt)
      solvePose(a.pose, a.w.v, a.phase, a.time)
      applyPose(a.model, a.pose, HANDS, a.time)
    }
  })
  return <>{all.map((a, i) => <primitive key={i} object={a.root} />)}</>
}

/** The other cars and the people on the pavements. A phone that cannot keep up goes without them. */
export function Traffic({ night, near }: { night: () => number; near: { current: number } }) {
  const weak = usePerf((s) => s.weak)
  if (weak || OFF) return null
  return (
    <>
      <Suspense fallback={null}>
        <Cars night={night} near={near} />
      </Suspense>
      <Suspense fallback={null}>
        <Walkers />
      </Suspense>
    </>
  )
}
