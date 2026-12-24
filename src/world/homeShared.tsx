import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CircleGeometry, PlaneGeometry, type BufferGeometry } from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { usePlayerStore } from '@/state/usePlayerStore'
import type { buildHome } from '@/home/buildHome'
import { CAMERA_ONLY_COLLIDERS, FRONT_DOOR_COLLIDER, HOME_COLLIDERS, SPOTS } from '@/home/homeLayout'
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
    return [make(new CircleGeometry(0.445, 40), 5.2, 1.5, -6.372, 0), make(new PlaneGeometry(0.5, 0.7), 6.968, 1.5, -7.7, -Math.PI / 2)]
  }, [])
  useEffect(() => () => mirrors.forEach((r) => { r.geometry.dispose(); r.dispose() }), [mirrors])
  useFrame(() => {
    const { x, z } = usePlayerStore.getState()
    for (const r of mirrors) r.visible = Math.hypot(r.position.x - x, r.position.z - z) < 1.7
  })
  return <>{mirrors.map((r) => <primitive key={r.uuid} object={r} />)}</>
}

/** The chandelier, the bedside lamp and the dining pendant. */
export function HomeLights() {
  return (
    <>
      <pointLight position={[1.7, 2.1, -3.2]} intensity={9} distance={9} decay={2} color="#ffd9a0" />
      <pointLight position={[5.6, 2.3, -4.6]} intensity={7} distance={8} decay={2} color="#ffd2c0" />
      <pointLight position={[3.9, 2.5, -8.0]} intensity={6} distance={8} decay={2} color="#ffe6c4" />
    </>
  )
}
