import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PlaneGeometry, type Group } from 'three'
import { createPerformer } from '@/actions/performer'
import { contactMaterial } from '@/environment/surface'
import { live } from '@/actions/live'
import { advancePhase, applyBed, applyGesture, createPose, solvePose, type Gesture, type Pose } from './animations/pose'
import { FINGERS, SIDES, createCharacterModel, usePlayerGltf, type CharacterModel } from './model'

/** The soft dark patch under her feet: she stands on the floor also where no sun reaches. */
const CONTACT = contactMaterial(0.3)
const PATCH = new PlaneGeometry(0.72, 0.72)

type V3 = [number, number, number]

export interface PlayerCharacterProps {
  /** Target ground speed in m/s: 0 = idle, ~1.45 = walk, ~3.6 = run. Blended smoothly. A ref lets a controller change it every frame without re-rendering. */
  speed: number | { current: number }
  position?: V3
  /** Heading in radians about +y (0 faces +z). */
  rotationY?: number
  /** A standing, hands-busy gesture (brushing, eating, …) while `current` is not null; blends in and out. */
  gesture?: { current: Gesture | null }
  /** The game itself: actions are played out with real things (actions/), and the morning starts in her house dress. */
  acting?: boolean
  /** Holds the smile at 0..1 (the character inspector). */
  smile?: number | null
}

/** What the hands do in a gesture: how far the palms turn down (0 = facing each other, 1 = down) and how closed the fingers are (0 = relaxed, 1 = a fist), and how far the forearms turn in toward the middle (rad). */
const HANDS: Record<Gesture, { palm: number; curlL: number; curlR: number; inL: number; inR: number }> = {
  brush: { palm: 0.1, curlL: 0.1, curlR: 0.8, inL: 0.2, inR: 0.75 },
  mirror: { palm: -0.2, curlL: 0.05, curlR: 0.1, inL: 0, inR: 0.45 },
  dress: { palm: 0.1, curlL: 0.55, curlR: 0.55, inL: 0.55, inR: 0.55 },
  eat: { palm: 0.1, curlL: 0.6, curlR: 0.6, inL: 0.2, inR: 0.75 },
  pack: { palm: 0.3, curlL: 0.35, curlR: 0.35, inL: 0.1, inR: 0.1 },
  open: { palm: 0.5, curlL: 0.05, curlR: 0.5, inL: 0, inR: 0.05 },
  wash: { palm: 0.25, curlL: 0.2, curlR: 0.2, inL: 0.4, inR: 0.4 },
  mask: { palm: -0.1, curlL: 0.35, curlR: 0.35, inL: 0.5, inR: 0.5 },
  gloves: { palm: 0.45, curlL: 0.1, curlR: 0.3, inL: 0.55, inR: 0.55 },
  sit: { palm: 0.85, curlL: 0.08, curlR: 0.5, inL: 0.2, inR: 0.25 },
}

/** The rest pose of the model: arms hang 12° out from the body and the elbows are 6° bent. */
const REST_ABDUCT = 0.1
const REST_ELBOW = 0.1

const smooth = (now: number, goal: number, rate: number, dt: number) => now + (goal - now) * (1 - Math.exp(-rate * dt))

export interface PoseHands {
  palm: number
  curlL: number
  curlR: number
  inL: number
  inR: number
}

/** Puts a solved pose on the skeleton. Every joint's rest rotation is zero, so its axes are the character's: +x her left, +y up, +z forward. */
export function applyPose(m: CharacterModel, pose: Pose, hands: PoseHands, time: number): void {
  const { bone } = m
  bone('hips').position.set(pose.bodyX, m.hipY + pose.bodyY, 0)
  bone('hips').rotation.set(-pose.recline, pose.hipsYaw, 0)
  // the bend of the back is shared by the waist and the chest, and the turn of the head by the neck
  const twist = pose.torsoYaw - pose.hipsYaw
  const breath = Math.sin(time * 1.9) * 0.006
  bone('spine').rotation.set(pose.torsoPitch * 0.5, twist * 0.5, pose.torsoRoll * 0.5)
  bone('chest').rotation.set(pose.torsoPitch * 0.5 - breath, twist * 0.5, pose.torsoRoll * 0.5)
  bone('neck').rotation.set(pose.headPitch * 0.4 + breath, pose.headYaw * 0.4, pose.headRoll * 0.4)
  bone('head').rotation.set(pose.headPitch * 0.6, pose.headYaw * 0.6, pose.headRoll * 0.6)
  // small, quick glances: a gaze that never moves looks like a doll's
  const beat = Math.floor(time / 1.7)
  const glance = Math.sin(beat * 12.9) * 0.09
  const nod = Math.sin(beat * 7.3) * 0.03
  for (const s of SIDES) {
    const k = s === 'L' ? 1 : -1
    const leg = s === 'L' ? pose.legL : pose.legR
    const arm = s === 'L' ? pose.armL : pose.armR
    const curl = s === 'L' ? hands.curlL : hands.curlR
    bone(`eye${s}`).rotation.set(nod, glance, 0)
    bone(`thigh${s}`).rotation.set(-leg.thigh, 0, 0)
    bone(`shin${s}`).rotation.set(leg.knee, 0, 0)
    bone(`foot${s}`).rotation.set(leg.foot, 0, 0)
    // a raised arm lifts the shoulder with it
    const raise = Math.max(0, arm.pitch - 0.6) * 0.22
    bone(`shoulder${s}`).rotation.set(-arm.pitch * 0.08, 0, k * raise * 0.6)
    bone(`upperArm${s}`).rotation.set(-arm.pitch * 0.92, -k * (s === 'L' ? hands.inL : hands.inR), k * (arm.abduct - REST_ABDUCT * Math.min(1, 0.4 + arm.pitch)))
    const roll = -k * hands.palm * (Math.PI / 2)
    bone(`foreArm${s}`).rotation.set(-(arm.elbow - REST_ELBOW), roll * 0.35, 0, 'XYZ')
    bone(`hand${s}`).rotation.set(0.05, roll * 0.65, 0)
    FINGERS.forEach((f, i) => {
      const bend = curl * (0.95 + 0.08 * i)
      bone(`${f}1${s}`).rotation.set(0, 0, -k * bend)
      bone(`${f}2${s}`).rotation.set(0, 0, -k * bend * 1.25)
    })
    bone(`thumb1${s}`).rotation.set(curl * 0.25, 0, -k * curl * 0.3)
    bone(`thumb2${s}`).rotation.set(curl * 0.3, 0, -k * curl * 0.35)
  }
  const morph = m.face.morphTargetInfluences
  if (morph) {
    morph[0] = Math.min(Math.max(pose.blink, 0), 1)
    morph[1] = Math.min(Math.max(pose.smile, 0), 1)
  }
}

function Student({ speed, position = [0, 0, 0], rotationY = 0, gesture, acting = false, smile = null }: PlayerCharacterProps) {
  const gltf = usePlayerGltf()
  const model = useMemo(() => createCharacterModel(gltf), [gltf])
  const pose = useMemo(() => createPose(), [])
  const performer = useMemo(() => createPerformer(model, acting), [model, acting])
  const scene = useThree((s) => s.scene)
  const root = useRef<Group>(null)
  const state = useRef({ speed: 0, phase: 0, time: 0, gestureW: 0, gestureKind: 'brush' as Gesture, sat: 0 })
  const hands = useRef({ palm: 0, curlL: 0, curlR: 0, inL: 0, inR: 0 })

  // the things she handles stand in the world, not on her
  useEffect(() => {
    scene.add(performer.group)
    live.ready = true
    return () => {
      live.ready = false
      scene.remove(performer.group)
      performer.dispose()
    }
  }, [scene, performer])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1)
    const st = state.current
    const target = typeof speed === 'number' ? speed : speed.current
    st.speed = smooth(st.speed, target, 6, dt)
    if (Math.abs(target - st.speed) < 0.005) st.speed = target
    st.phase = advancePhase(st.phase, st.speed, dt)
    st.time += dt
    solvePose(pose, st.speed, st.phase, st.time)
    const wanted = gesture?.current ?? null
    if (wanted) st.gestureKind = wanted
    st.gestureW = smooth(st.gestureW, wanted ? 1 : 0, 9, dt)
    if (st.gestureW < 0.002) st.gestureW = 0
    const act = acting ? performer.posture() : null
    // a scripted action needs only its posture: the arms go where the things are
    if (act) st.gestureW = st.sat
    st.sat = smooth(st.sat, act ? act.sit : st.gestureKind === 'sit' && wanted ? 1 : 0, 10, dt)
    if (st.sat < 0.002) st.sat = 0
    if (act) {
      if (st.sat > 0) applyGesture(pose, 'sit', st.sat, st.time)
      applyBed(pose, act.bed, act.lie)
      pose.smile = Math.max(pose.smile, act.glad)
      if (act.shut > 0) {
        pose.blink = Math.max(pose.blink, act.shut)
        pose.smile *= 1 - act.shut
      }
      pose.torsoPitch += act.lean
      pose.headPitch += act.nod - act.lean * 0.4
      pose.headYaw += act.turn
    } else if (st.gestureW > 0) applyGesture(pose, st.gestureKind, st.gestureW, st.time)

    const h = hands.current
    const goal = act ? { palm: act.sit * 0.8, curlL: performer.curl.L, curlR: performer.curl.R, inL: 0, inR: 0 } : wanted ? HANDS[wanted] : null
    const running = Math.max(0, Math.min(1, (st.speed - 1.6) / 1.5))
    h.palm = smooth(h.palm, goal?.palm ?? 0, 9, dt)
    h.curlL = smooth(h.curlL, goal?.curlL ?? 0.55 * running, 9, dt)
    h.curlR = smooth(h.curlR, goal?.curlR ?? 0.55 * running, 9, dt)
    h.inL = smooth(h.inL, goal?.inL ?? 0.25 * running, 9, dt)
    h.inR = smooth(h.inR, goal?.inR ?? 0.25 * running, 9, dt)
    if (smile !== null) pose.smile = smile
    applyPose(model, pose, h, st.time)
    for (const mesh of model.seated) if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[0] = st.sat
    if (root.current) performer.update(root.current, st.time, dt)
  })

  return (
    <group ref={root} position={position} rotation={[0, rotationY, 0]}>
      <primitive object={model.root} />
      <mesh geometry={PATCH} material={CONTACT} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.013, 0.02]} />
    </group>
  )
}

/**
 * The player: a dental student in a white lab coat, dusty-rose hijab and crossbody bag. A skinned human model
 * (see model.ts) moved every frame by the same pose solver as before (animations/pose.ts), so walking, running, the
 * morning gestures and sitting keep their timing. The world shows at once; she appears when her model has loaded.
 */
export function PlayerCharacter(props: PlayerCharacterProps) {
  return (
    <Suspense fallback={null}>
      <Student {...props} />
    </Suspense>
  )
}

usePlayerGltf.preload()
