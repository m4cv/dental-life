import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, type DirectionalLight, type Group, type PerspectiveCamera } from 'three'
import { anchorAt } from '@/actions/choreo'
import { live } from '@/actions/live'
import { CAM, CAM_INDOOR, applyLook, cameraOffset, createCam, easeArm, fovForAspect, indoorPitch, safeDistance } from '@/camera/followCamera'
import { PlayerCharacter } from '@/character/PlayerCharacter'
import { RUN_SPEED, WALK_SPEED, type Gesture } from '@/character/animations/pose'
import { DEFAULT_QUALITY, GRAPHICS_PROFILES } from '@/config/graphics'
import { PALETTE } from '@/config/palette'
import { rigOrder } from './rigOrder'
import { wakeCamera } from './wakeCamera'
import { startAction, stepAction, turnToward, type Action } from '@/controls/interaction'
import { input, readDrive, readStick, resetInput, takeLook } from '@/controls/input'
import { createPlayer, stepPlayer, wrapAngle, type Bounds, type Collider } from '@/controls/movement'
import type { Spot } from '@/home/homeLayout'
import { nearestSpot, type Prompt } from '@/home/routine'
import { useWakeStore } from '@/state/useWakeStore'
import { useSettings } from '@/state/useSettings'
import { useControlStore } from '@/state/useControlStore'
import { useDriveStore } from '@/state/useDriveStore'
import { usePlayerStore } from '@/state/usePlayerStore'
import { usePromptStore } from '@/state/usePromptStore'
import type { CarModel } from '@/vehicle/buildCar'
import { CAR, ENTER_REACH, carColliders, createCar, distanceToCar, exitSpot, stepCar, type CarState } from '@/vehicle/carPhysics'

/** Something to do at fixed spots: walk close, tap Interact, she walks in and plays a gesture. */
export interface RigInteraction {
  spots: readonly Spot[]
  /** What the button offers at a spot (null = nothing left to do there). */
  promptAt: (spot: Spot) => Prompt | null
  /** How long the action takes and which gesture it plays. */
  actionAt: (spot: Spot) => { seconds: number; gesture: Gesture }
  /** Called when she presses the button, before she walks in (Stage 9: a lecture notes how she is marked). */
  onStart?: (spot: Spot) => void
  /** Called as the gesture runs, with its progress in 2 % steps from 0 to 1 (Stage 9: the clock follows a lecture). */
  onProgress?: (spot: Spot, progress: number) => void
  /** Something else decides how far the action is (Stage 11: a dental case); null = it runs by the clock. At 1 it is done. */
  progressOf?: (spot: Spot) => number | null
  /** Called when the gesture finishes. */
  onDone: (spot: Spot) => void
}

/** A car she can get into (Stage 6): where it stands, what it bumps into, and its 3D model. */
export interface RigVehicle {
  start: { x: number; z: number; heading: number }
  /** True: the game starts with her already sitting in it (?drive=1). */
  startsDriving: boolean
  /** The colliders near the car (a car needs a wider net than a person). */
  colliders: (x: number, z: number) => readonly Collider[]
  model: CarModel
}

export interface RigConfig {
  spawn: { x: number; z: number; heading: number }
  /** Height of the floor the character stands on. */
  groundY: number
  /**
   * Where the floor is higher or lower than groundY (steps, a raised floor): the height under (x, z). She rises and sinks
   * to it with a quick ease, so a step is a small climb and not a jump; the camera follows her height. The car stays at groundY.
   */
  groundAt?: (x: number, z: number) => number
  /** Called every frame with where the camera pivot is (her, or the car she drives): a scene can move a light with her. */
  onFrame?: (x: number, z: number) => void
  bounds: Bounds
  /**
   * Read every frame, so a door can add or remove its collider while the game runs. Gets the
   * player's position, so a big world can hand back only the colliders near her.
   */
  colliders: (x: number, z: number) => readonly Collider[]
  /** What the camera avoids: the colliders above plus things she can walk under (default: just the colliders). */
  cameraColliders?: (x: number, z: number) => readonly Collider[]
  /**
   * Indoors: the camera stays under the ceiling, may come close and climbs to a bird's-eye view when
   * the way back is blocked. A function lets one world have inside and outside (return Infinity to
   * keep the tight-space camera without a ceiling, or undefined for the open-air camera).
   */
  ceilingY?: number | ((x: number, z: number) => number | undefined)
  /**
   * Called about four times a second with the metres the body (her, or the car she drives) has moved since the last
   * call and where it is now: the scene advances the clock and notices arrival from it.
   */
  onTravel?: (metres: number, x: number, z: number) => void
  /** Wanted camera distance when a game starts (the player can pinch to change it). */
  camDist?: number
  sun: { offset: readonly [number, number, number]; intensity: number; color?: string; half: number; far?: number }
  /** The sun can change with where she is (indoors / outdoors); the change is eased. */
  sunAt?: (x: number, z: number) => { offset: readonly [number, number, number]; intensity: number; color?: string }
  interaction?: RigInteraction
  /** True while she is too tired to run. */
  weary?: () => boolean
  vehicle?: RigVehicle
}

/** ?act=eat,0.3 holds one action at one moment of it, to look at it (a test aid). */
const held = new URLSearchParams(window.location.search).get('act')?.split(',')

/** The chase camera behind the car: further back and a little higher than behind a person. */
const DRIVE_CAM = { dist: 6.2, pitch: 0.3, pivotY: 1.15 } as const

/**
 * While she does something the camera comes round to the side she faces, closer and lower, so what her hands do can be seen
 * (from behind, her back hides it). It picks the side with the most room. Dragging it by hand still works.
 */
const ACT_CAM = { dist: 1.75, pitch: 0.16, pivotY: 1.22, seatedY: 0.95, ahead: 0.2, enough: 1.4, sides: [2.15, -2.15, 1.8, -1.8, 1.5, -1.5, 1.2, -1.2, 2.5, -2.5, 0.9, -0.9] } as const
/** At a mirror: over her shoulder, so that her face is seen in it. */
const MIRROR_SIDES = [0.62, -0.62, 0.85, -0.85] as const

const promptKey = (p: Prompt | null) => (p ? `${p.id}|${p.label}|${p.enabled}|${p.note ?? ''}` : '')

/**
 * The player, her controller and the follow camera in one component, so the order inside a
 * frame is always: read input → (action or move) → place the character → place the camera.
 * With a car (Stage 6) the same loop also drives it: while she sits in it the car takes the place of
 * the character (movement, camera, light and read-out all follow the car).
 */
export function PlayerRig({ config }: { config: RigConfig }) {
  const { spawn, groundY, bounds, ceilingY, sun: sunCfg, interaction, vehicle } = config
  const group = useRef<Group>(null)
  const sun = useRef<DirectionalLight>(null)
  const speed = useRef(0)
  /** The height of her feet: groundY, or what config.groundAt says, eased. */
  const footY = useRef(config.groundAt ? config.groundAt(spawn.x, spawn.z) : groundY)
  const gesture = useRef<Gesture | null>(null)
  const player = useRef(createPlayer(spawn.x, spawn.z, spawn.heading))
  const cam = useRef(createCam(spawn.heading, config.camDist))
  /** The car, when there is one: it stands where it was parked until she gets in. */
  const car = useRef<CarState | null>(vehicle ? createCar(vehicle.start.x, vehicle.start.z, vehicle.start.heading) : null)
  const driving = useRef(false)
  /** The camera settings of walking, put back when she gets out. */
  const walkCam = useRef({ dist: 0, pitch: 0 })
  /** Seconds of play so far, and when the camera was last dragged by hand (the chase camera waits after a drag). */
  const clock = useRef(0)
  const lastDrag = useRef(-10)
  const exitNote = useRef(-10)
  /** How far the camera is tipped over her own pitch when the space is tight (eased, so it never jumps). */
  const boost = useRef(0)
  const sunNow = useRef({ offset: [...sunCfg.offset] as [number, number, number], intensity: sunCfg.intensity })
  const tint = useRef(new Color(PALETTE.sun))
  const recenterTo = useRef<number | null>(null)
  const readoutClock = useRef(0)
  /** Where the body was last frame and how far it has gone since the last report (a jump of 12 m or more cannot be a frame of driving, so it is not counted). */
  const lastBody = useRef<[number, number] | null>(null)
  const travelled = useRef(0)
  const action = useRef<Action | null>(null)
  /** 0 = the usual camera, 1 = the close one of an action; where the usual one looked; and whether this action has turned it yet. */
  const close = useRef(0)
  const yawBefore = useRef<number | null>(null)
  /** How far in front of her this action's camera looks (0 when that would be inside a cupboard). */
  const ahead = useRef(0)
  /** How much the film of her waking up has the camera (1), easing to the usual one (0). */
  const film = useRef(0)
  const shownPrompt = useRef('')
  const shownProgress = useRef(-1)
  const fineProgress = useRef(-1)
  const { shadowMapSize } = GRAPHICS_PROFILES[DEFAULT_QUALITY]

  /** She gets into the car: the character is hidden, the camera moves behind the car. */
  const enterCar = () => {
    const c = cam.current
    const k = car.current
    if (!vehicle || !k) return
    driving.current = true
    lastBody.current = null
    useDriveStore.setState({ driving: true, kmh: 0, gear: 'D' })
    walkCam.current = { dist: c.dist, pitch: c.pitch }
    c.dist = DRIVE_CAM.dist
    c.pitch = DRIVE_CAM.pitch
    recenterTo.current = k.heading
    input.gas = false
    input.brake = false
    useControlStore.getState().setRun(false)
    vehicle.model.setDriverVisible(true)
    if (group.current) group.current.visible = false
    shownPrompt.current = ''
    usePromptStore.setState({ prompt: null })
  }

  /** She steps out on the nearest free side; if there is no room anywhere she stays in. */
  const exitCar = (colliders: readonly Collider[]): boolean => {
    const k = car.current
    if (!vehicle || !k) return false
    const spot = exitSpot(k, colliders, bounds)
    if (!spot) return false
    const p = player.current
    p.x = spot.x
    p.z = spot.z
    footY.current = config.groundAt ? config.groundAt(p.x, p.z) : groundY
    p.vx = 0
    p.vz = 0
    p.speed = 0
    p.heading = spot.heading
    driving.current = false
    lastBody.current = null
    useDriveStore.setState({ driving: false, kmh: 0, gear: 'D' })
    const c = cam.current
    c.dist = walkCam.current.dist || c.dist
    c.pitch = walkCam.current.pitch || c.pitch
    // the camera stays where the chase camera was (behind the car): turning it behind her would put it inside the car
    recenterTo.current = null
    input.gas = false
    input.brake = false
    vehicle.model.setDriverVisible(false)
    if (group.current) group.current.visible = true
    shownPrompt.current = ''
    usePromptStore.setState({ prompt: null })
    return true
  }

  useEffect(() => {
    resetInput()
    live.id = null
    useControlStore.getState().setRun(false)
    usePlayerStore.setState({ active: true })
    usePromptStore.setState({ prompt: null, busy: null })
    useDriveStore.setState({ driving: false, kmh: 0, gear: 'D' })
    const show = held && interaction?.spots.find((q) => q.id === held[0])
    if (show && interaction) {
      const a = interaction.actionAt(show)
      player.current.x = show.x
      player.current.z = show.z
      player.current.heading = show.heading
      footY.current = config.groundAt ? config.groundAt(show.x, show.z) : groundY
      action.current = startAction(show, a.seconds, a.gesture)
    }
    if (vehicle && car.current) {
      vehicle.model.place(car.current, 0)
      if (vehicle.startsDriving) enterCar()
    }
    return () => {
      resetInput()
      usePlayerStore.setState({ active: false })
      usePromptStore.setState({ prompt: null, busy: null })
      useDriveStore.setState({ driving: false, kmh: 0, gear: 'D' })
    }
  }, [])

  useFrame(({ camera }, delta) => {
    const p = player.current
    const c = cam.current
    const k = car.current
    const dt = Math.min(delta, 0.1)
    const isDriving = driving.current && !!k && !!vehicle
    clock.current += dt
    const footColliders = config.colliders(p.x, p.z)
    const camX = isDriving && k ? k.x : p.x
    const camZ = isDriving && k ? k.z : p.z
    const camColliders = config.cameraColliders ? config.cameraColliders(camX, camZ) : isDriving && vehicle && k ? vehicle.colliders(k.x, k.z) : footColliders

    // ---- something outside the rig moves her: waking up in bed, a saved game ----
    const order = rigOrder.take()
    if (order) {
      if (driving.current && vehicle) {
        driving.current = false
        vehicle.model.setDriverVisible(false)
        useDriveStore.setState({ driving: false, kmh: 0, gear: 'D' })
        if (group.current) group.current.visible = true
      }
      if (order.at) {
        // whatever she was doing (sleeping) is over
        action.current = null
        gesture.current = null
        live.id = null
        yawBefore.current = null
        close.current = 0
        shownPrompt.current = ''
        usePromptStore.setState({ prompt: null, busy: null })
        Object.assign(p, createPlayer(order.at.x, order.at.z, order.at.heading))
        footY.current = config.groundAt ? config.groundAt(p.x, p.z) : groundY
        c.yaw = order.at.cam ?? order.at.heading
        recenterTo.current = null
        lastBody.current = null
      }
      const wake = order.wake && interaction?.spots.find((q) => q.id === 'wake')
      if (wake && interaction) {
        const a = interaction.actionAt(wake)
        action.current = { ...startAction(wake, a.seconds, a.gesture), phase: 'act' }
        Object.assign(p, createPlayer(wake.x, wake.z, wake.heading))
        live.id = 'wake'
        live.p = 0
        shownPrompt.current = ''
        usePromptStore.setState({ prompt: null, busy: null })
      }
      if (order.skip && action.current?.spot.id === 'wake') action.current.t = action.current.seconds
      if (order.car && k && vehicle) {
        Object.assign(k, createCar(order.car.x, order.car.z, order.car.heading))
        vehicle.model.place(k, 0)
      }
    }
    if (k) Object.assign(rigOrder.car, { x: k.x, z: k.z, heading: k.heading })
    rigOrder.heading = p.heading

    // ---- camera input: drag / pinch / wheel, and the recenter button ----
    const look = takeLook()
    if (look.dx !== 0 || look.dy !== 0 || look.zoom !== 0) {
      const { look: turn, invert } = useSettings.getState()
      applyLook(c, look.dx * turn, look.dy * turn * (invert ? -1 : 1), look.zoom)
      if (look.dx !== 0) recenterTo.current = null
      if (look.dx !== 0 || look.dy !== 0) lastDrag.current = clock.current
    }
    if (input.recenter) {
      input.recenter = false
      recenterTo.current = isDriving && k ? k.heading : p.heading
    }
    if (recenterTo.current !== null) {
      const diff = wrapAngle(recenterTo.current - c.yaw)
      c.yaw = wrapAngle(c.yaw + diff * (1 - Math.exp(-8 * dt)))
      if (Math.abs(diff) < 0.01) recenterTo.current = null
    }

    const wantsInteract = input.interact
    input.interact = false

    if (isDriving && k && vehicle) {
      // ================= in the car =================
      const drive = readDrive()
      const near = vehicle.colliders(k.x, k.z)
      stepCar(k, drive, delta, near, bounds)
      vehicle.model.place(k, dt)

      // Get out: only when (nearly) stopped
      const canExit = Math.abs(k.speed) < CAR.exitSpeed
      const noRoom = clock.current - exitNote.current < 2
      const prompt: Prompt = { id: 'car', label: 'Get out', enabled: canExit, note: !canExit ? 'Stop the car first' : noRoom ? 'No room to get out here' : undefined }
      const key = promptKey(prompt)
      if (key !== shownPrompt.current) {
        shownPrompt.current = key
        usePromptStore.setState({ prompt })
      }
      if (wantsInteract && canExit) {
        if (!exitCar(near)) exitNote.current = clock.current
      }

      // the chase camera swings in behind the car as it moves, unless she has just dragged it by hand
      if (driving.current && recenterTo.current === null && clock.current - lastDrag.current > 1.8 && Math.abs(k.speed) > 0.5) {
        const rate = 1.2 + Math.min(Math.abs(k.speed), CAR.maxSpeed) * 0.25
        c.yaw = wrapAngle(c.yaw + wrapAngle(k.heading - c.yaw) * (1 - Math.exp(-rate * dt)))
      }
      speed.current = 0
    } else {
      // ================= on foot =================
      // ---- interaction: offer a prompt, start an action when asked ----
      if ((interaction || vehicle) && !action.current) {
        // the nearest place that has something to offer now (two can share a spot at different times of the day)
        const reach = interaction ? interaction.spots.filter((q) => Math.abs(q.x - p.x) < 2 && Math.abs(q.z - p.z) < 2 && Math.hypot(q.x - p.x, q.z - p.z) <= q.radius) : []
        const offers = reach.map((q) => ({ q, prompt: interaction?.promptAt(q) ?? null })).filter((o) => o.prompt)
        const able = offers.filter((o) => o.prompt?.enabled)
        const spot = nearestSpot(p.x, p.z, (able.length ? able : offers).map((o) => o.q))
        let prompt = offers.find((o) => o.q === spot)?.prompt ?? null
        let carPrompt = false
        if (!prompt && vehicle && k && distanceToCar(p.x, p.z, k) <= ENTER_REACH) {
          prompt = { id: 'car', label: 'Get in car', enabled: true }
          carPrompt = true
        }
        const key = promptKey(prompt)
        if (key !== shownPrompt.current) {
          shownPrompt.current = key
          usePromptStore.setState({ prompt })
        }
        if (wantsInteract && prompt?.enabled) {
          if (carPrompt) {
            enterCar()
          } else if (spot && interaction) {
            const a = interaction.actionAt(spot)
            action.current = startAction(spot, a.seconds, a.gesture)
            shownProgress.current = 0
            fineProgress.current = -1
            shownPrompt.current = ''
            interaction.onStart?.(spot)
            usePromptStore.setState({ prompt: null, busy: { label: prompt.label, progress: 0 } })
          }
        }
      }

      // ---- move (or run the action that has taken over the stick) ----
      let sx = 0
      let sy = 0
      let maxSpeed = WALK_SPEED
      let faceTo: number | null = null
      const act = action.current
      if (act) {
        const waking = act.spot.id === 'wake'
        // she wakes when she can be seen: the clock of the scene waits for her model
        if (waking && !live.ready) act.t = 0
        const s = stepAction(act, p, dt, c.yaw)
        if (held?.[1]) {
          s.progress = Number(held[1])
          s.done = false
        }
        const led = act.phase === 'act' ? (interaction?.progressOf?.(act.spot) ?? null) : null
        if (led !== null) {
          act.t = led * act.seconds
          s.progress = led
          s.done = false
        }
        sx = s.stick[0]
        sy = s.stick[1]
        faceTo = s.faceTo
        gesture.current = act.phase === 'act' ? act.gesture : null
        if (act.phase === 'act') {
          live.id = act.spot.id
          live.p = s.progress
          live.seconds = act.seconds
          if (yawBefore.current === null && !waking) {
            yawBefore.current = c.yaw
            const stand = anchorAt(act.spot, 0.5)
            const eye = footY.current + (act.gesture === 'sit' || act.gesture === 'eat' ? ACT_CAM.seatedY : ACT_CAM.pivotY)
            let best = -1
            for (const reach of [ACT_CAM.ahead, 0]) {
              const from: [number, number, number] = [stand.x + Math.sin(act.spot.heading) * reach, eye, stand.z + Math.cos(act.spot.heading) * reach]
              for (const side of act.spot.id === 'mirror' ? MIRROR_SIDES : ACT_CAM.sides) {
                const yaw = act.spot.heading + side
                const arm = safeDistance(from, yaw, ACT_CAM.pitch, ACT_CAM.dist, camColliders, Infinity, 0.3, CAM_INDOOR.margin)
                if (best < ACT_CAM.enough && arm > best + 0.1) {
                  best = arm
                  ahead.current = reach
                  recenterTo.current = wrapAngle(yaw)
                }
              }
            }
          }
        }
        const shown = Math.round(s.progress * 20) / 20
        if (shown !== shownProgress.current) {
          shownProgress.current = shown
          const busy = usePromptStore.getState().busy
          if (busy) usePromptStore.setState({ busy: { ...busy, progress: shown } })
        }
        if (act.phase === 'act') {
          const fine = Math.round(s.progress * 50) / 50
          if (fine !== fineProgress.current) {
            fineProgress.current = fine
            interaction?.onProgress?.(act.spot, fine)
          }
        }
        // she stays in bed while the night falls: the morning's order gets her up
        if (s.done && act.spot.id === 'bed') {
          if (usePromptStore.getState().busy) {
            usePromptStore.setState({ busy: null })
            interaction?.onDone(act.spot)
          }
        } else if (s.done && waking && useWakeStore.getState().phase !== null) {
          // she smiles at whoever looks until the words are gone
          if (useWakeStore.getState().phase === 'sleep') interaction?.onDone(act.spot)
        } else if (s.done) {
          if (waking) c.yaw = act.spot.heading
          action.current = null
          gesture.current = null
          live.id = null
          if (!waking) recenterTo.current = yawBefore.current
          yawBefore.current = null
          usePromptStore.setState({ busy: null })
          if (!waking) interaction?.onDone(act.spot)
        }
      } else {
        const stick = readStick()
        sx = stick[0]
        sy = stick[1]
        maxSpeed = (useControlStore.getState().run || input.keyRun) && !(config.weary?.() ?? false) ? RUN_SPEED : WALK_SPEED
      }
      // the parked car is in the way (a car she is not sitting in is an obstacle)
      const walkColliders = vehicle && k ? [...footColliders, ...carColliders(k)] : footColliders
      // while she is at it she stands (or sits) where the action puts her: the chair she sits on must not push her off
      if (act?.phase !== 'act') stepPlayer(p, sx, sy, c.yaw, maxSpeed, delta, walkColliders, bounds)
      else p.speed = 0
      if (faceTo !== null) p.heading = turnToward(p.heading, faceTo, dt)
      if (act?.phase === 'act') {
        // exactly on the spot (or onto the chair), so that her hands meet the things
        const to = anchorAt(act.spot, live.p)
        const kk = act.spot.id === 'wake' ? 1 : 1 - Math.exp(-14 * dt)
        p.x += (to.x - p.x) * kk
        p.z += (to.z - p.z) * kk
      }

      // ---- place the character (her feet ease to the floor under her: a step is a small climb) ----
      const floor = config.groundAt ? config.groundAt(p.x, p.z) : groundY
      footY.current = Math.abs(floor - footY.current) > 1 ? floor : footY.current + (floor - footY.current) * (1 - Math.exp(-18 * dt))
      group.current?.position.set(p.x, footY.current, p.z)
      if (group.current) group.current.rotation.y = p.heading
      speed.current = p.speed
      if (vehicle && k) vehicle.model.place(k, dt)
    }

    // ---- sun follows what she is in or on, so shadows stay sharp wherever she goes ----
    const baseY = isDriving ? groundY : footY.current
    const light = sun.current
    if (light) {
      const goal = config.sunAt ? config.sunAt(camX, camZ) : sunCfg
      const kk = 1 - Math.exp(-3 * dt)
      const now = sunNow.current
      for (let i = 0; i < 3; i++) now.offset[i] += (goal.offset[i] - now.offset[i]) * kk
      now.intensity += (goal.intensity - now.intensity) * kk
      light.intensity = now.intensity
      if (goal.color) light.color.lerp(tint.current.set(goal.color), kk)
      light.position.set(camX + now.offset[0], baseY + now.offset[1], camZ + now.offset[2])
      light.target.position.set(camX, baseY, camZ)
      light.target.updateMatrixWorld()
    }

    // ---- place the camera (spring-arm keeps it out of walls, ceiling and ground) ----
    const fx = isDriving && k ? k.x : p.x
    const fz = isDriving && k ? k.z : p.z
    const was = lastBody.current
    if (was) {
      const d = Math.hypot(fx - was[0], fz - was[1])
      // a slow machine can move the car 6 m in one frame; there is no teleport here (the first frame and getting in or out reset lastBody)
      if (d < 12) travelled.current += d
    }
    lastBody.current = [fx, fz]
    const acting = !isDriving && live.id !== null
    close.current += ((acting ? 1 : 0) - close.current) * (1 - Math.exp(-4.5 * dt))
    if (close.current < 0.002) close.current = 0
    const near = close.current
    const mix = (from: number, to: number) => from + (to - from) * near
    const actY = action.current?.gesture === 'sit' || action.current?.gesture === 'eat' ? ACT_CAM.seatedY : ACT_CAM.pivotY
    const pivot: [number, number, number] = [fx, baseY + mix(isDriving ? DRIVE_CAM.pivotY : CAM.pivotY, actY), fz]
    if (near > 0) {
      // look at what is in front of her, not at the middle of her back
      pivot[0] += Math.sin(p.heading) * ahead.current * near
      pivot[2] += Math.cos(p.heading) * ahead.current * near
    }
    config.onFrame?.(fx, fz)
    const ceiling = typeof ceilingY === 'function' ? ceilingY(fx, fz) : ceilingY
    let pitch = mix(c.pitch, ACT_CAM.pitch + (c.pitch - CAM.pitchDefault) * 0.6)
    const dist = mix(c.dist, Math.min(ACT_CAM.dist, c.dist))
    let wantedArm: number
    if (ceiling !== undefined) {
      // tight-space camera: the player's own pitch, raised only as far as needed for a decent arm
      const goal = acting ? 0 : indoorPitch(pivot, c.yaw, c.pitch, c.dist, camColliders, ceiling) - c.pitch
      boost.current += (goal - boost.current) * (1 - Math.exp(-(goal > boost.current ? 8 : 3) * dt))
      pitch += boost.current
      wantedArm = safeDistance(pivot, c.yaw, pitch, dist, camColliders, ceiling, CAM_INDOOR.armMin, CAM_INDOOR.margin)
    } else {
      boost.current = 0
      wantedArm = safeDistance(pivot, c.yaw, pitch, dist, camColliders)
    }
    c.arm = easeArm(c.arm, wantedArm, dt)
    const o = cameraOffset(c.yaw, pitch, c.arm)
    camera.position.set(pivot[0] + o[0], pivot[1] + o[1], pivot[2] + o[2])
    camera.lookAt(pivot[0], pivot[1], pivot[2])
    const phase = useWakeStore.getState().phase
    if (live.id === 'wake' || phase === 'title') film.current = 1
    else if (film.current > 0) film.current = Math.max(0, film.current - dt / 1.3)
    if (film.current > 0) wakeCamera(camera, live.id === 'wake' ? live.p : 1, film.current, p, clock.current)
    const lens = camera as PerspectiveCamera
    // a little wider at speed: the road rushes past
    const fov = fovForAspect(lens.aspect) + (isDriving && k ? (Math.min(Math.abs(k.speed), CAR.maxSpeed) / CAR.maxSpeed) * 6 : 0)
    if (Math.abs(lens.fov - fov) > 0.01) {
      lens.fov = fov
      lens.updateProjectionMatrix()
    }

    // ---- low-rate read-out for the diagnostics panel, the speedometer and the CI tests ----
    readoutClock.current += delta
    if (readoutClock.current >= 0.25) {
      readoutClock.current = 0
      config.onTravel?.(travelled.current, fx, fz)
      travelled.current = 0
      const deg = Math.round(((c.yaw * 180) / Math.PI + 360) % 360)
      if (isDriving && k) {
        usePlayerStore.setState({ x: k.x, z: k.z, y: groundY, speed: Math.abs(k.speed), camDeg: deg, camDist: c.dist })
        useDriveStore.setState({ kmh: Math.round(Math.abs(k.speed) * 3.6), gear: k.speed < -0.1 ? 'R' : 'D' })
      } else {
        usePlayerStore.setState({ x: p.x, z: p.z, y: footY.current, speed: p.speed, camDeg: deg, camDist: c.dist })
      }
    }
  })

  return (
    <>
      <directionalLight
        ref={sun}
        intensity={sunCfg.intensity}
        color={PALETTE.sun}
        castShadow
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-left={-sunCfg.half}
        shadow-camera-right={sunCfg.half}
        shadow-camera-top={sunCfg.half}
        shadow-camera-bottom={-sunCfg.half}
        shadow-camera-near={1}
        shadow-camera-far={sunCfg.far ?? 40}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      <group ref={group} position={[spawn.x, groundY, spawn.z]} rotation={[0, spawn.heading, 0]}>
        <PlayerCharacter speed={speed} gesture={gesture} acting={!!interaction} />
      </group>
    </>
  )
}
