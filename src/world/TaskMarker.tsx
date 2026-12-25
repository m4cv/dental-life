import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, CircleGeometry, DoubleSide, InstancedMesh, MeshBasicMaterial, Mesh, Object3D, RingGeometry, SRGBColorSpace, Sprite, SpriteMaterial, Group } from 'three'
import { live } from '@/actions/live'
import { objectiveOf, pinFloor, wayFor } from '@/life/objective'
import { along, type Way } from '@/map/walk'
import { MAP_PLACES } from '@/map/places'
import { useAcademicStore } from '@/state/useAcademicStore'
import { useCaseStore } from '@/state/useCaseStore'
import { useClinicStore } from '@/state/useClinicStore'
import { useDriveStore } from '@/state/useDriveStore'
import { useLifeStore } from '@/state/useLifeStore'
import { useMapStore } from '@/state/useMapStore'
import { useObjectiveStore } from '@/state/useObjectiveStore'
import { usePlayerStore } from '@/state/usePlayerStore'
import { useRoutineStore } from '@/state/useRoutineStore'
import { useWakeStore } from '@/state/useWakeStore'
import { floorHeightAt } from '@/university/uniLayout'
import { rigOrder } from './rigOrder'

const PINK = '#ff4f97'
const DOTS = 26
const GAP = 0.6

/** A pin with the picture of the task in it, drawn once per picture. */
function pinTexture(icon: string): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 160
  const g = c.getContext('2d') as CanvasRenderingContext2D
  g.shadowColor = 'rgba(60,10,35,0.45)'
  g.shadowBlur = 8
  g.shadowOffsetY = 3
  g.fillStyle = PINK
  g.beginPath()
  g.arc(64, 62, 50, Math.PI * 0.78, Math.PI * 0.22)
  g.quadraticCurveTo(86, 122, 64, 150)
  g.quadraticCurveTo(42, 122, 64 + 50 * Math.cos(Math.PI * 0.78), 62 + 50 * Math.sin(Math.PI * 0.78))
  g.fill()
  g.shadowColor = 'transparent'
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.arc(64, 62, 40, 0, Math.PI * 2)
  g.fill()
  g.font = '46px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(icon, 64, 65)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/**
 * Shows where the thing she does now is: a pin over it (seen faintly through walls), a ring on the floor where she stands for it and
 * dots that run along the floor to it. It also works out, four times a second, what that thing is, for the cards.
 */
export function TaskMarker() {
  const clock = useRef(1)
  const way = useRef<Way | null>(null)
  const things = useMemo(() => {
    const group = new Group()
    const front = new Sprite(new SpriteMaterial({ transparent: true, depthWrite: false, sizeAttenuation: false, toneMapped: false, fog: false }))
    const back = new Sprite(new SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, opacity: 0.42, toneMapped: false, fog: false }))
    for (const s of [back, front]) {
      s.center.set(0.5, 0.06)
      s.renderOrder = 20
      group.add(s)
    }
    const flat = (opacity: number) => new MeshBasicMaterial({ color: PINK, transparent: true, opacity, depthWrite: false, toneMapped: false, side: DoubleSide, fog: false })
    const ring = new Mesh(new RingGeometry(0.27, 0.34, 40), flat(0.9))
    ring.rotation.x = -Math.PI / 2
    const dots = new InstancedMesh(new CircleGeometry(0.085, 16), flat(0.85), DOTS)
    dots.frustumCulled = false
    group.add(ring, dots)
    // a layer of their own: the camera sees it, the mirrors do not
    for (const o of group.children) o.layers.set(1)
    return { group, front, back, ring, dots, icons: new Map<string, CanvasTexture>(), dummy: new Object3D() }
  }, [])

  useEffect(
    () => () => {
      useObjectiveStore.setState({ now: null, way: null })
      for (const t of things.icons.values()) t.dispose()
      things.front.material.dispose()
      things.back.material.dispose()
      things.ring.geometry.dispose()
      things.ring.material.dispose()
      things.dots.geometry.dispose()
      ;(things.dots.material as MeshBasicMaterial).dispose()
      things.dots.dispose()
    },
    [things],
  )

  useFrame(({ clock: time, size, camera }, delta) => {
    camera.layers.enable(1)
    clock.current += delta
    // while her hands are busy the card stays at what she is doing
    if (clock.current > 0.25 && (live.id === null || !useObjectiveStore.getState().now)) {
      clock.current = 0
      const p = usePlayerStore.getState()
      const life = useLifeStore.getState()
      const a = useAcademicStore.getState()
      const now = objectiveOf({
        x: p.x, z: p.z, driving: useDriveStore.getState().driving, car: rigOrder.car, routine: useRoutineStore.getState().routine, day: a.day, record: a.record,
        prep: useClinicStore.getState().prep, did: life.did, energy: life.needs.energy, money: life.money,
      })
      way.current = wayFor(p, now)
      const was = useObjectiveStore.getState().now
      useObjectiveStore.setState({ now: was && was.id === now.id && was.text === now.text && was.where === now.where && was.kind === now.kind && was.step?.[0] === now.step?.[0] && was.pin?.x === now.pin?.x && was.pin?.z === now.pin?.z ? was : now, way: way.current })
    }
    const { group, front, back, ring, dots, icons, dummy } = things
    const { now } = useObjectiveStore.getState()
    const goal = useMapStore.getState().goal
    const place = goal ? MAP_PLACES.find((m) => m.id === goal) : null
    const { x, z } = usePlayerStore.getState()
    const driving = useDriveStore.getState().driving
    const pin = goal ? (place ? { x: place.x, y: 3, z: place.z } : null) : (now?.pin ?? null)
    group.visible = !!now && (live.id === null || live.id === 'wake') && !useCaseStore.getState().now && useWakeStore.getState().phase === null && !useLifeStore.getState().panel
    if (!group.visible || !now) return
    const t = time.elapsedTime
    const far = pin ? Math.hypot(pin.x - x, pin.z - z) : Infinity
    front.visible = back.visible = far < 160
    if (pin && front.visible) {
      const icon = place?.icon ?? now.icon
      let map = icons.get(icon)
      if (!map) icons.set(icon, (map = pinTexture(icon)))
      for (const s of [front, back]) {
        if (s.material.map !== map) {
          s.material.map = map
          s.material.needsUpdate = true
        }
        s.position.set(pin.x, pinFloor(pin.x, pin.z) + pin.y + 0.05 * Math.abs(Math.sin(t * 2.6)), pin.z)
        // about 46 px high on a phone held sideways, the same near and far
        const h = 0.105 * Math.min(1.3, Math.max(0.8, 390 / size.height))
        s.scale.set(h * 0.8, h, 1)
      }
    }
    const w = goal || driving ? null : way.current
    ring.visible = !!w && !!now.stand && !goal && far < 60
    if (ring.visible && now.stand) {
      ring.position.set(now.stand.x, floorHeightAt(now.stand.x, now.stand.z) + 0.03, now.stand.z)
      ring.scale.setScalar(1 + 0.12 * Math.sin(t * 3.2))
    }
    // the dots keep their distance to the goal and run towards it
    let shown = 0
    if (w && w.length > 0.9) {
      const run = (t * 0.9) % GAP
      for (let s = 0.55 + ((w.length - 0.55) % GAP) - GAP + run; s < w.length - 0.4 && shown < DOTS; s += GAP) {
        if (s < 0.5) continue
        const q = along(w.points, s)
        dummy.position.set(q.x, floorHeightAt(q.x, q.z) + 0.025, q.z)
        dummy.rotation.set(-Math.PI / 2, 0, 0)
        // smaller near her feet and at the far end
        dummy.scale.setScalar(Math.min(1, (s - 0.4) / 0.6, (DOTS - shown) / 8))
        dummy.updateMatrix()
        dots.setMatrixAt(shown++, dummy.matrix)
      }
    }
    dots.count = shown
    dots.instanceMatrix.needsUpdate = true
  })
  return <primitive object={things.group} />
}
