import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CircleGeometry, PlaneGeometry, type BufferGeometry, type PointLight } from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { usePerf } from '@/state/usePerf'
import { usePlayerStore } from '@/state/usePlayerStore'
import type { buildHome } from '@/home/buildHome'
import { CAMERA_ONLY_COLLIDERS, DRESSER, FRONT_DOOR_COLLIDER, HOME_COLLIDERS, SPOTS } from '@/home/homeLayout'
import { actionFor, isHomeSpotId, promptFor } from '@/home/routine'
import { WARDROBE_DOOR, WARDROBE_OPEN, sample, scriptOf } from '@/actions/choreo'
import { live } from '@/actions/live'
import { useRoutineStore } from '@/state/useRoutineStore'
import type { RigInteraction } from './PlayerRig'

// What the home scene (Stage 4) and the neighbourhood scene (Stage 5) share: the colliders of the
// house with the front door shut and open, the morning-routine interaction, the animation of the
// doors and the tap, and the three warm lights seen in the photographs.

/** Colliders with the front door shut, and with it open (the doorway is then a gap). */
export const COLLIDERS_SHUT = [...HOME_COLLIDERS, FRONT_DOOR_COLLIDER]
export const COLLIDERS_OPEN = HOME_COLLIDERS
/** The same, plus the ceiling fixtures and air-conditioners the camera keeps out of. */
export const CAMERA_SHUT = [...COLLIDERS_SHUT, ...CAMERA_ONLY_COLLIDERS]
export const CAMERA_OPEN = [...COLLIDERS_OPEN, ...CAMERA_ONLY_COLLIDERS]

/** How far the front door swings open (radians, about the hinge, out onto the porch). */
const DOOR_OPEN_ANGLE = -Math.PI / 2 + 0.08

export const INTERACTION: RigInteraction = {
  spots: SPOTS,
  promptAt: (spot) => promptFor(spot, useRoutineStore.getState().routine),
  actionAt: (spot) => actionFor(spot),
  onDone: (spot) => {
    if (isHomeSpotId(spot.id)) useRoutineStore.getState().finish(spot.id)
  },
}

/** Swings the front door with the routine, slides the wardrobe's door and runs the bathroom tap. */
export function useHomeAnimation(home: ReturnType<typeof buildHome>): void {
  const doorAngle = useRef(0)
  useFrame((_, delta) => {
    const { routine } = useRoutineStore.getState()
    const wanted = routine.doorOpen ? DOOR_OPEN_ANGLE : 0
    doorAngle.current += (wanted - doorAngle.current) * (1 - Math.exp(-5 * Math.min(delta, 0.1)))
    home.frontDoor.rotation.y = doorAngle.current
    // the wardrobe opens under her hand and slides shut again; the bathroom tap runs while she needs it
    home.wardrobeDoor.position.x = WARDROBE_DOOR.x + (live.id === 'dress' ? sample(WARDROBE_OPEN, live.p) * WARDROBE_DOOR.slide : 0)
    home.setBlanket(live.id === 'wake' || live.id === 'bed' ? live : null)
    home.water.visible = live.id === 'brush' && sample(scriptOf('brush')?.water, live.p) > 0.5
  })
}

/** The two mirrors of the home: they show her while she stands near one (a second look at the room, drawn small, and only then). */
export function HomeMirrors() {
  const mirrors = useMemo(() => {
    const make = (geometry: BufferGeometry, x: number, y: number, z: number, turn: number) => {
      const r = new Reflector(geometry, { textureWidth: 512, textureHeight: 512, color: 0xbfc4c8, multisample: 0 })
      r.position.set(x, y, z)
      r.rotation.y = turn
      r.visible = false
      return r
    }
    return [make(new CircleGeometry(0.445, 40), DRESSER.x, 1.5, -2.828, Math.PI), make(new PlaneGeometry(0.5, 0.7), 6.968, 1.5, -7.7, -Math.PI / 2)]
  }, [])
  useEffect(() => () => mirrors.forEach((r) => { r.geometry.dispose(); r.dispose() }), [mirrors])
  useFrame(() => {
    const { x, z } = usePlayerStore.getState()
    const { weak } = usePerf.getState()
    for (const r of mirrors) r.visible = !weak && Math.hypot(r.position.x - x, r.position.z - z) < 2.6
  })
  return <>{mirrors.map((r) => <primitive key={r.uuid} object={r} />)}</>
}

/** The chandelier, the bedside lamp and the dining pendant. */
const HOME_LAMPS = [
  { at: [1.7, 2.1, -3.2], power: 9, reach: 9, color: '#ffd9a0' },
  { at: [5.6, 2.3, -4.6], power: 7, reach: 8, color: '#ffd2c0' },
  { at: [3.9, 2.5, -8.0], power: 6, reach: 8, color: '#ffe6c4' },
] as const

/**
 * The three warm lights of the home. Outdoors they are of no use there, so at night the same three become the street lamps nearest
 * to her (`outside`): a phone never pays for more than these.
 */
export function HomeLights({ outside }: { outside?: { lamps: readonly { x: number; z: number }[]; night: () => number; inHome: (x: number, z: number) => boolean } }) {
  const lights = useRef<(PointLight | null)[]>([])
  const clock = useRef(1)
  useFrame((_, delta) => {
    // her face gets the light of the lamp while the camera looks at her
    if (live.id === 'wake') {
      lights.current[1]?.position.set(3.9, 1.95, -4.0)
      clock.current = 1
      return
    }
    if (!outside) return
    clock.current += delta
    if (clock.current < 0.25) return
    clock.current = 0
    const { x, z } = usePlayerStore.getState()
    const home = outside.inHome(x, z)
    const night = outside.night()
    const near = home || night < 0.05 ? [] : [...outside.lamps].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, 3)
    HOME_LAMPS.forEach((h, i) => {
      const l = lights.current[i]
      if (!l) return
      const street = near[i]
      if (street) l.position.set(street.x, 6.1, street.z)
      else l.position.set(h.at[0], h.at[1], h.at[2])
      l.intensity = street ? 95 * night : home || Math.hypot(x, z) < 30 ? h.power * (1 + 0.8 * night) : 0
      l.distance = street ? 30 : h.reach
    })
  })
  return (
    <>
      {HOME_LAMPS.map((h, i) => (
        <pointLight key={i} ref={(l) => void (lights.current[i] = l)} position={[...h.at]} intensity={h.power} distance={h.reach} decay={2} color={h.color} />
      ))}
    </>
  )
}
