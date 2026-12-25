import { useEffect, useMemo, useRef } from 'react'
import type { HemisphereLight, MeshBasicMaterial, PointLight } from 'three'
import { Soundscape } from '@/audio/Soundscape'
import { useDriveStore } from '@/state/useDriveStore'
import { Traffic, makeBeam, movingColliders } from '@/traffic/Traffic'
import { daylight } from '@/environment/daytime'
import { buildPlaces } from '@/life/buildPlaces'
import { tired } from '@/life/life'
import { Shopkeepers } from '@/npcs/Shopkeepers'
import { useLifeStore } from '@/state/useLifeStore'
import { LAMPS } from '@/street/streetLayout'
import { NORTH_LAMPS, SHAAB_LAMPS, UNI_LAMPS } from '@/streets/routeLayout'
import { buildGrid, queryGrid } from '@/controls/spatial'
import { Mountains } from '@/environment/Mountains'
import { SkyLight } from '@/environment/SkyLight'
import { CampusPeople } from '@/npcs/CampusPeople'
import { Patients } from '@/npcs/Patients'
import { MouthView } from '@/clinic/MouthView'
import { useCaseStore } from '@/state/useCaseStore'
import { useFrame } from '@react-three/fiber'
import { CLINIC_TAP, sample, scriptOf } from '@/actions/choreo'
import { live } from '@/actions/live'
import { buildHome, waterThread } from '@/home/buildHome'
import { CAMERA_ONLY_COLLIDERS, CEILING_Y, FRONT_DOOR_COLLIDER, HOME_SPAWN } from '@/home/homeLayout'
import { formatClock } from '@/home/routine'
import { spawnFromQuery } from '@/home/spawn'
import { dayFromQuery } from '@/academics/timetable'
import { restore, saveNow } from '@/save/storage'
import { useAppStore } from '@/state/useAppStore'
import { useWakeStore } from '@/state/useWakeStore'
import { useMapStore } from '@/state/useMapStore'
import { useAcademicStore } from '@/state/useAcademicStore'
import { useClinicStore } from '@/state/useClinicStore'
import { useRouteStore } from '@/state/useRouteStore'
import { useRoutineStore } from '@/state/useRoutineStore'
import { buildStreet } from '@/street/buildStreet'
import { insideHome } from '@/street/streetLayout'
import { buildRoute } from '@/streets/buildRoute'
import { ROUTE_BOUNDS, ROUTE_CAMERA_COLLIDERS, ROUTE_CAR_COLLIDERS, WORLD_COLLIDERS, atUniversity, minutesFor } from '@/streets/routeLayout'
import { buildCampus } from '@/university/buildCampus'
import { CEIL_Y, campusZoneAt, enteredBuilding, floorHeightAt, insideBuilding } from '@/university/uniLayout'
import { buildCar } from '@/vehicle/buildCar'
import { carFromQuery, startsDriving } from '@/vehicle/carLayout'
import { CarDriver } from './CarDriver'
import { CAMPUS_INTERACTION } from './campusInteraction'
import { HomeLights, HomeMirrors, useHomeAnimation } from './homeShared'
import { PlayerRig, type RigConfig } from './PlayerRig'
import { TaskMarker } from './TaskMarker'

/**
 * Colliders are kept in a coarse grid, so the 330-odd colliders of the world cost a handful of
 * tests per frame. One grid per state of the front door; the camera's grids reach further because
 * the camera can sit several metres behind her, and also include the things hanging from ceilings.
 */
const WORLD = WORLD_COLLIDERS
const BOUNDS = ROUTE_BOUNDS
const GRIDS = {
  moveShut: buildGrid([...WORLD, FRONT_DOOR_COLLIDER], BOUNDS, 12, 2),
  moveOpen: buildGrid(WORLD, BOUNDS, 12, 2),
  camShut: buildGrid([...WORLD, FRONT_DOOR_COLLIDER, ...CAMERA_ONLY_COLLIDERS, ...ROUTE_CAMERA_COLLIDERS], BOUNDS, 12, 10.5),
  camOpen: buildGrid([...WORLD, ...CAMERA_ONLY_COLLIDERS, ...ROUTE_CAMERA_COLLIDERS], BOUNDS, 12, 10.5),
  // the car is wider and longer than a person: its collision circles reach about 2 m from its centre; it cannot climb the university's steps
  carShut: buildGrid([...WORLD, FRONT_DOOR_COLLIDER, ...ROUTE_CAR_COLLIDERS], BOUNDS, 12, 3.2),
  carOpen: buildGrid([...WORLD, ...ROUTE_CAR_COLLIDERS], BOUNDS, 12, 3.2),
}

const clock = () => useRoutineStore.getState().routine.minutes
const STREET_LIGHT = { lamps: [...LAMPS, ...NORTH_LAMPS, ...SHAAB_LAMPS, ...UNI_LAMPS], night: () => daylight(clock()).lamps, inHome: insideHome }

/** Indoors the sun is mostly overhead (soft shadows under the furniture); outdoors it is a low morning sun from the east. */
const SUN_INDOORS = { offset: [2, 14, 3], intensity: 0.9 } as const
/** Inside the university there are floors above her: no sun at all, the ceiling panels light the rooms. */
const SUN_NONE = { offset: [2, 14, 3], intensity: 0 } as const
const SUN_OUTDOORS = { offset: [20, 16, 8], intensity: 2.7 } as const

/**
 * Stage 5: the home, its walled yard and the neighbourhood around it as ONE world, so she walks out
 * of the front door and down the lane without a loading screen. The camera and the light switch
 * between indoors and outdoors by where she stands (see PlayerRig).
 * Stage 6: a car is parked in the lane; she can get in and drive anywhere the streets allow.
 * Stage 7: Ninety Street goes on north to a roundabout, Al-Shaab Street leads west to the university's
 * gate, and the clock runs with the distance once she has left home.
 * Stage 8: the university's main entrance is open. Up three steps she walks into the lobby, the corridor,
 * two lecture halls and an office, and out through the back door into the courtyard. Inside, the camera
 * stays under the ceiling and a light travels with her.
 *
 * Stage 10: the dental clinic in the west wing's ground floor, through the double door at the west end of the corridor.
 *
 * Add ?routine=done to skip the morning routine (the front door starts open), ?prep=done to skip the clinic's wash, mask and gloves, ?at=x,z,deg to
 * start anywhere in the neighbourhood, ?car=x,z,deg to park the car somewhere else and ?drive=1 to
 * start in the driver's seat (all for testing and for looking around).
 */
export function NeighbourhoodScene() {
  const home = useMemo(() => buildHome(), [])
  const street = useMemo(() => buildStreet(), [])
  const route = useMemo(() => buildRoute(), [])
  const campus = useMemo(() => buildCampus(), [])
  const places = useMemo(() => buildPlaces(), [])
  const campusLight = useRef<PointLight>(null)
  /** How near the closest other car is (0..1), for the ear. */
  const noise = useRef(0)
  const fill = useRef<HemisphereLight>(null)
  /** Under a roof: the sky lights less, and only through the windows. */
  const roof = useRef(true)
  const clinicWater = useMemo(() => {
    const w = waterThread(0.23)
    w.position.set(CLINIC_TAP[0], CLINIC_TAP[1] - 0.075, CLINIC_TAP[2])
    return w
  }, [])
  useFrame(() => {
    if (fill.current) fill.current.intensity = 0.35 - 0.22 * (roof.current ? 0 : daylight(clock()).lamps)
    const lamps = useDriveStore.getState().driving ? daylight(clock()).lamps : 0
    beam.visible = lamps > 0.05
    ;(beam.material as MeshBasicMaterial).opacity = lamps
    clinicWater.visible = live.id === 'wash' && sample(scriptOf('wash')?.water, live.p) > 0.5
  })
  // Stage 13: a saved game goes on where she was
  const saved = useMemo(() => useAppStore.getState().load, [])
  const spawn = useMemo(() => saved?.player ?? spawnFromQuery(window.location.search, BOUNDS, HOME_SPAWN), [saved])
  const car = useMemo(() => buildCar(), [])
  const beam = useMemo(() => {
    const b = makeBeam()
    car.group.add(b)
    return b
  }, [car])
  const carStart = useMemo(() => saved?.car ?? carFromQuery(window.location.search, BOUNDS), [saved])

  useEffect(() => {
    const store = useRoutineStore.getState()
    store.reset()
    useRouteStore.getState().reset()
    const academic = useAcademicStore.getState()
    academic.reset()
    // ?day=sat|sun|mon|tue|wed|thu picks the day without the menu (a test aid)
    const queryDay = dayFromQuery(window.location.search)
    if (queryDay) academic.setDay(queryDay)
    // a new game: nothing done yet to get ready for the clinic (?prep=done skips it: a test aid)
    useClinicStore.getState().reset()
    useCaseStore.getState().reset()
    useLifeStore.getState().start()
    if (useAcademicStore.getState().day === 'fri') store.reset(true)
    if (new URLSearchParams(window.location.search).get('prep') === 'done') useClinicStore.getState().skip()
    if (new URLSearchParams(window.location.search).get('routine') === 'done') store.skipToDoor()
    useMapStore.getState().set(null)
    if (saved) restore(saved)
    else useWakeStore.getState().begin()
    // the game writes itself down every few seconds, and when the phone turns to something else
    const timer = window.setInterval(saveNow, 8000)
    const hidden = () => document.visibilityState === 'hidden' && saveNow()
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', hidden)
      home.dispose()
      street.dispose()
      route.dispose()
      campus.dispose()
      places.dispose()
      useLifeStore.setState({ on: false, panel: null })
      useWakeStore.getState().end()
      car.dispose()
    }
  }, [home, street, route, campus, car, places, saved])

  const rig = useMemo<RigConfig>(
    () => ({
      spawn,
      groundY: 0,
      bounds: BOUNDS,
      colliders: (x, z) => [...queryGrid(useRoutineStore.getState().routine.doorOpen ? GRIDS.moveOpen : GRIDS.moveShut, x, z), ...movingColliders(x, z, 2)],
      cameraColliders: (x, z) => queryGrid(useRoutineStore.getState().routine.doorOpen ? GRIDS.camOpen : GRIDS.camShut, x, z),
      onTravel: (metres, x, z) => {
        const routine = useRoutineStore.getState()
        // the clock only moves with her once she has left (indoors the routine steps set the time)
        if (!routine.routine.doorOpen) return
        routine.advance(minutesFor(metres, x, z))
        if (useRouteStore.getState().arrivedAt === null && atUniversity(x, z)) {
          const now = useRoutineStore.getState().routine.minutes
          useRouteStore.getState().arrive(now)
          routine.say(`You have arrived at the university: ${formatClock(now)}`)
        }
        if (useRouteStore.getState().enteredAt === null && enteredBuilding(x, z)) {
          const now = useRoutineStore.getState().routine.minutes
          useRouteStore.getState().enter(now)
          routine.say('Welcome to the University of Science & Technology')
        }
      },
      groundAt: floorHeightAt,
      onFrame: (x, z) => {
        // the light inside the university travels with her and fades away outdoors
        const home_ = insideHome(x, z)
        roof.current = home_ || insideBuilding(x, z)
        // behind curtains and a shut door nothing of the town can be seen, and beyond the haze nothing of the neighbourhood: neither is drawn
        const room = campusZoneAt(x, z)
        const shut = (home_ && !useRoutineStore.getState().routine.doorOpen) || room === 'hall1' || room === 'hall2' || room === 'office' || room === 'clinic'
        street.group.visible = !shut && z > -275
        route.group.visible = !shut
        const light = campusLight.current
        if (!light) return
        light.position.set(x, floorHeightAt(x, z) + 3.1, z)
        light.intensity += ((insideBuilding(x, z) ? 17 : 0) - light.intensity) * 0.2
      },
      ceilingY: (x, z) => (insideHome(x, z) ? CEILING_Y : insideBuilding(x, z) ? CEIL_Y : Infinity),
      camDist: 3.6,
      sun: { ...SUN_INDOORS, half: 12, far: 80 },
      sunAt: (x, z) => {
        if (insideBuilding(x, z)) return SUN_NONE
        const d = daylight(clock())
        if (insideHome(x, z)) return { ...SUN_INDOORS, intensity: SUN_INDOORS.intensity * (1 - 0.85 * d.lamps), color: d.color }
        return { offset: d.sun, intensity: d.power, color: d.color }
      },
      weary: () => useLifeStore.getState().on && tired(useLifeStore.getState().needs),
      interaction: CAMPUS_INTERACTION,
      vehicle: {
        start: carStart,
        startsDriving: saved ? saved.driving : startsDriving(window.location.search),
        colliders: (x, z) => [...queryGrid(useRoutineStore.getState().routine.doorOpen ? GRIDS.carOpen : GRIDS.carShut, x, z), ...movingColliders(x, z, 5)],
        model: car,
      },
    }),
    [spawn, car, carStart, saved, street, route],
  )

  useHomeAnimation(home)

  return (
    <>
      <SkyLight sun={SUN_OUTDOORS.offset} inside={() => roof.current} minutes={clock} />
      <Mountains minutes={clock} />
      <hemisphereLight ref={fill} args={['#f3efe6', '#b9a98c', 0.35]} />
      <HomeLights outside={STREET_LIGHT} />
      <HomeMirrors />
      <primitive object={home.group} />
      <primitive object={street.group} />
      <primitive object={route.group} />
      <primitive object={campus.group} />
      <primitive object={places.group} />
      <Shopkeepers />
      <CampusPeople />
      <Patients />
      <MouthView />
      <primitive object={clinicWater} />
      <pointLight ref={campusLight} intensity={0} distance={15} decay={2} color="#fff1d6" />
      <primitive object={car.group} />
      <CarDriver car={car} />
      <Traffic night={STREET_LIGHT.night} near={noise} />
      <Soundscape traffic={noise} />
      <PlayerRig config={rig} />
      <TaskMarker />
    </>
  )
}
