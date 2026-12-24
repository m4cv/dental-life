import { PALETTE } from '@/config/palette'
import { SkyLight } from '@/environment/SkyLight'
import { COURTYARD_COLLIDERS, SPAWN, WORLD_BOUNDS } from './courtyardLayout'
import { PlayerRig, type RigConfig } from './PlayerRig'
import { CourtyardBackdrop } from './TestScene'

/** The courtyard paving is 4 cm thick, so the character stands on top of it. */
const RIG: RigConfig = {
  spawn: SPAWN,
  groundY: 0.04,
  bounds: WORLD_BOUNDS,
  colliders: () => COURTYARD_COLLIDERS,
  // Sun direction, kept fixed relative to the player so her shadow always lands on screen.
  sun: { offset: [7, 13, 9], intensity: 2.5, half: 7 },
}

/** Where the sun stands (the bright side of the sky). */
const SUN_DIR = [7, 9, 9] as const

/**
 * The Stage 3 test set: the player walks and runs around the courtyard with touch controls.
 * Since Stage 4 the home is the default scene; this one stays reachable at ?scene=courtyard so the
 * movement and camera tests keep running against the same set.
 */
export function PlayableScene() {
  return (
    <>
      <SkyLight sun={SUN_DIR} fog={[30, 120]} />
      <hemisphereLight args={[PALETTE.skyLight, PALETTE.sand, 0.35]} />
      <CourtyardBackdrop />
      <PlayerRig config={RIG} />
    </>
  )
}
