import { useEffect, useMemo } from 'react'
import { SkyLight } from '@/environment/SkyLight'
import { buildHome } from '@/home/buildHome'
import { CEILING_Y, HOME_BOUNDS } from '@/home/homeLayout'
import { spawnFromQuery } from '@/home/spawn'
import { useRoutineStore } from '@/state/useRoutineStore'
import { CAMERA_OPEN, CAMERA_SHUT, COLLIDERS_OPEN, COLLIDERS_SHUT, HomeLights, HomeMirrors, INTERACTION, useHomeAnimation } from './homeShared'
import { TaskMarker } from './TaskMarker'
import { PlayerRig, type RigConfig } from './PlayerRig'

/** Where the sun stands (the bright side of the sky). */
const SUN_DIR = [7, 9, 9] as const

/**
 * Stage 4: the home alone, as a walkable interior with a morning routine. Since Stage 5 the default
 * scene is the whole neighbourhood (NeighbourhoodScene); this one stays reachable at ?scene=home so
 * the Stage 4 tests keep running against the same set. Rooms, furniture and colours follow the
 * photographs; the layout (room sizes, door positions) is estimated until a plan exists.
 */
export function HomeScene() {
  const home = useMemo(() => buildHome(), [])
  const spawn = useMemo(() => spawnFromQuery(window.location.search), [])

  useEffect(() => {
    useRoutineStore.getState().reset()
    return () => home.dispose()
  }, [home])

  const rig = useMemo<RigConfig>(
    () => ({
      spawn,
      groundY: 0,
      bounds: HOME_BOUNDS,
      colliders: () => (useRoutineStore.getState().routine.doorOpen ? COLLIDERS_OPEN : COLLIDERS_SHUT),
      cameraColliders: () => (useRoutineStore.getState().routine.doorOpen ? CAMERA_OPEN : CAMERA_SHUT),
      ceilingY: CEILING_Y,
      camDist: 3.2,
      // Mostly overhead: indoors the sun is only there to give her and the furniture soft shadows.
      sun: { offset: [2, 14, 3], intensity: 0.9, half: 6 },
      interaction: INTERACTION,
    }),
    [spawn],
  )

  useHomeAnimation(home)

  return (
    <>
      <SkyLight sun={SUN_DIR} fog={[25, 90]} inside={() => true} />
      <hemisphereLight args={['#f3efe6', '#b9a98c', 0.35]} />
      <HomeLights />
      <HomeMirrors />
      <primitive object={home.group} />
      <PlayerRig config={rig} />
      <TaskMarker />
    </>
  )
}
