/**
 * Procedural locomotion for the main character. Pure maths — no three.js, no React — so it can
 * be unit-tested in Node (scripts/test-pose.mjs) and reused by any controller.
 *
 * Conventions (character local space: +y up, +z forward, +x = the character's LEFT):
 *  - Every pitch angle here is "forward positive" (a thigh swung forward is positive).
 *    The renderer converts to three.js rotations for each kind of segment.
 *  - Speeds are metres per second. Idle = 0, WALK_SPEED, RUN_SPEED are the blend anchors.
 */

/** Skeleton dimensions in metres. Standing ankle height = hipY - thigh - shin. */
export const RIG = {
  hipY: 0.85,
  hipX: 0.09,
  thigh: 0.4,
  shin: 0.37,
  ankleY: 0.08,
  waistY: 0.95,
  shoulderY: 1.3,
  shoulderX: 0.175,
  upperArm: 0.28,
  foreArm: 0.25,
  neckY: 1.42,
  headCenterY: 1.52,
} as const

/** Extra hem depth at full stride, as a fraction (1.45× deeper at a run). */
export const SKIRT_FLARE_MAX = 0.45

export const WALK_SPEED = 1.45
export const RUN_SPEED = 3.6

const TAU = Math.PI * 2

export interface LegPose {
  /** Hip swing, forward positive (rad). */
  thigh: number
  /** Knee flexion, >= 0 bends the shin backwards (rad). */
  knee: number
  /** Ankle compensation in three.js rotation.x sign (rad). */
  foot: number
}

export interface ArmPose {
  /** Shoulder swing, forward positive (rad). */
  pitch: number
  /** Arm lifted away from the body (rad, >= 0 is outward). */
  abduct: number
  /** Elbow flexion, forward positive (rad). */
  elbow: number
}

export interface Pose {
  bodyX: number
  /** The whole body tipped back from the hips (rad): lying down is about π/2. */
  recline: number
  bodyY: number
  hipsYaw: number
  torsoPitch: number
  torsoYaw: number
  torsoRoll: number
  headPitch: number
  headYaw: number
  headRoll: number
  /** 0 = eyes open, 1 = closed. */
  blink: number
  /** 0 = her calm face (a closed, gentle smile), 1 = the wide smile that shows her teeth. */
  smile: number
  /** Coat hem swing, forward positive (rad). */
  skirtPitch: number
  skirtRoll: number
  /** Coat hem depth multiplier, 1 … 1 + SKIRT_FLARE_MAX, so legs never poke through at a run. */
  skirtFlare: number
  bagRoll: number
  bagPitch: number
  legL: LegPose
  legR: LegPose
  armL: ArmPose
  armR: ArmPose
}

export function createPose(): Pose {
  return {
    bodyX: 0,
    recline: 0,
    bodyY: 0,
    hipsYaw: 0,
    torsoPitch: 0,
    torsoYaw: 0,
    torsoRoll: 0,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    blink: 0,
    smile: 0,
    skirtPitch: 0,
    skirtRoll: 0,
    skirtFlare: 1,
    bagRoll: 0,
    bagPitch: 0,
    legL: { thigh: 0, knee: 0, foot: 0 },
    legR: { thigh: 0, knee: 0, foot: 0 },
    armL: { pitch: 0, abduct: 0, elbow: 0 },
    armR: { pitch: 0, abduct: 0, elbow: 0 },
  }
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => {
  const c = clamp(t, 0, 1)
  return c * c * (3 - 2 * c)
}

/** Standing, hands-busy actions of the morning routine (and opening a door), the three of getting ready for the clinic (Stage 10), and sitting. */
export type Gesture = 'brush' | 'mirror' | 'dress' | 'eat' | 'pack' | 'open' | 'wash' | 'mask' | 'gloves' | 'sit'

interface GestureShape {
  /** Right and left arm: shoulder pitch, elbow flexion, abduction (rad). */
  r: [number, number, number]
  l: [number, number, number]
  /** Torso and head pitch (rad, forward positive). */
  torso: number
  head: number
  /** Elbow wobble amplitude (rad) and rate (Hz) for the right arm; the left arm wobbles gently. */
  wobble: number
  hz: number
}

export const GESTURES: Record<Gesture, GestureShape> = {
  // brushing teeth: right hand at the mouth, quick small strokes
  brush: { r: [0.85, 2.1, 0.2], l: [0.35, 0.7, 0.1], torso: 0.1, head: 0.12, wobble: 0.14, hz: 3.2 },
  // checking the look in the mirror: right hand lifted to the hijab, slow
  mirror: { r: [1.2, 2.0, 0.3], l: [0.15, 0.3, 0.06], torso: 0.02, head: 0.02, wobble: 0.06, hz: 0.5 },
  // putting on / straightening the coat: both hands in front of the chest
  dress: { r: [0.85, 1.35, 0.25], l: [0.85, 1.35, 0.25], torso: 0.04, head: 0.08, wobble: 0.1, hz: 1.1 },
  // eating: right hand to the mouth, a slow bite rhythm, left hand holding the cup
  eat: { r: [0.8, 2.0, 0.18], l: [0.5, 1.0, 0.1], torso: 0.1, head: 0.1, wobble: 0.3, hz: 0.8 },
  // packing the bag: leaning toward the table, both hands forward and low
  pack: { r: [0.8, 0.45, 0.1], l: [0.8, 0.45, 0.1], torso: 0.3, head: 0.18, wobble: 0.12, hz: 1.4 },
  // opening a door: one arm forward
  open: { r: [1.0, 0.25, 0.08], l: [0.1, 0.25, 0.05], torso: 0.05, head: 0, wobble: 0.05, hz: 1 },
  // washing hands at the sink (Stage 10): both forearms forward over the basin, the hands rubbing together
  wash: { r: [0.75, 1.15, 0.12], l: [0.75, 1.15, 0.12], torso: 0.14, head: 0.2, wobble: 0.3, hz: 2.4 },
  // putting on a mask: both hands raised to the face, at the ears
  mask: { r: [0.95, 2.05, 0.12], l: [0.95, 2.05, 0.12], torso: 0.02, head: 0.04, wobble: 0.06, hz: 0.9 },
  // putting on gloves: both hands held out in front, the fingers working
  gloves: { r: [0.85, 1.05, 0.15], l: [0.85, 1.05, 0.15], torso: 0.06, head: 0.14, wobble: 0.2, hz: 1.8 },
  // sitting at a lecture desk (Stage 9): both forearms resting forward on the desk, the right hand writing a little
  sit: { r: [0.55, 1.25, 0.1], l: [0.55, 1.25, 0.1], torso: 0.05, head: 0.04, wobble: 0.05, hz: 0.7 },
}

/**
 * The legs of the seated pose (Stage 9): thighs almost level, shins straight down, feet flat. The body is lowered
 * so the ankles stay at standing height above the floor, which puts the hips about 0.54 m up, where the lecture
 * chairs' seats (0.475 m) take her weight.
 */
export const SIT_LEG: LegPose = { thigh: 1.35, knee: 1.35, foot: 0 }
/** Hip height of the seated pose above the floor (m). */
export const SIT_HIP_Y = RIG.ankleY - ankleHeight(SIT_LEG.thigh, SIT_LEG.knee) + RIG.hipY
/** The coat's hem lifts forward over the thighs while she sits (rad) and widens (a multiplier). */
const SIT_SKIRT_PITCH = 0.85
const SIT_SKIRT_FLARE = 1.3

/**
 * Blend a standing gesture over the walking pose. `w` is 0 (none) … 1 (full); `time` is the clock.
 * The legs and the body bob are left alone, so the character keeps standing on the ground.
 */
export function applyGesture(pose: Pose, gesture: Gesture, w: number, time: number): Pose {
  const g = GESTURES[gesture]
  const k = clamp(w, 0, 1)
  if (k <= 0) return pose
  const wob = g.wobble * Math.sin(time * g.hz * TAU)
  const wobL = 0.35 * g.wobble * Math.sin(time * g.hz * TAU + 1.3)
  pose.armR.pitch = lerp(pose.armR.pitch, g.r[0], k)
  pose.armR.elbow = lerp(pose.armR.elbow, g.r[1] + wob, k)
  pose.armR.abduct = lerp(pose.armR.abduct, g.r[2], k)
  pose.armL.pitch = lerp(pose.armL.pitch, g.l[0], k)
  pose.armL.elbow = lerp(pose.armL.elbow, g.l[1] + wobL, k)
  pose.armL.abduct = lerp(pose.armL.abduct, g.l[2], k)
  pose.torsoPitch = lerp(pose.torsoPitch, g.torso, k)
  pose.headPitch = lerp(pose.headPitch, g.head, k)
  if (gesture === 'sit') applySit(pose, k)
  return pose
}

/** Hips over the floor while she is on the bed, and how far she tips back (not quite flat: her head is on a pillow). */
const BED_HIP_Y = 0.67
const BED_LIE = 1.44
/** On the bed: legs stretched out on it, sitting up (`lie` 0) or on her back (1). `on` blends it over the pose before. */
export function applyBed(pose: Pose, on: number, lie: number): void {
  if (on <= 0) return
  pose.recline = BED_LIE * lie * on
  for (const leg of [pose.legL, pose.legR]) {
    // the legs stay flat on the bed whatever her back does
    leg.thigh = lerp(leg.thigh, Math.PI / 2 - BED_LIE * lie, on)
    leg.knee = lerp(leg.knee, 0.06, on)
    leg.foot = lerp(leg.foot, 0, on)
  }
  pose.bodyY = lerp(pose.bodyY, BED_HIP_Y - RIG.hipY, on)
  pose.bodyX = lerp(pose.bodyX, 0, on)
  // asleep nothing sways
  const calm = 1 - on * lie
  for (const k of ['hipsYaw', 'torsoYaw', 'torsoRoll', 'headYaw', 'headRoll'] as const) pose[k] *= calm
}

/** Sitting also bends the legs and lowers the body (the other gestures leave them alone). */
function applySit(pose: Pose, k: number): void {
  for (const leg of [pose.legL, pose.legR]) {
    leg.thigh = lerp(leg.thigh, SIT_LEG.thigh, k)
    leg.knee = lerp(leg.knee, SIT_LEG.knee, k)
    leg.foot = lerp(leg.foot, SIT_LEG.foot, k)
  }
  pose.bodyY = lerp(pose.bodyY, SIT_HIP_Y - RIG.hipY, k)
  pose.bodyX = lerp(pose.bodyX, 0, k)
  pose.hipsYaw = lerp(pose.hipsYaw, 0, k)
  pose.torsoYaw = lerp(pose.torsoYaw, 0, k)
  pose.torsoRoll = lerp(pose.torsoRoll, 0, k)
  pose.skirtPitch = lerp(pose.skirtPitch, SIT_SKIRT_PITCH, k)
  pose.skirtFlare = lerp(pose.skirtFlare, SIT_SKIRT_FLARE, k)
}

/** Position on the idle(0) → walk(1) → run(2) scale for a speed in m/s. */
export function gaitBlend(speed: number): number {
  const s = Math.max(0, speed)
  const u = s <= WALK_SPEED ? s / WALK_SPEED : 1 + (s - WALK_SPEED) / (RUN_SPEED - WALK_SPEED)
  return Math.min(u, 2)
}

/** Blend a value between its idle, walk and run settings. */
function mix3(idle: number, walk: number, run: number, u: number): number {
  return u <= 1 ? lerp(idle, walk, smooth(u)) : lerp(walk, run, smooth(u - 1))
}

/** Gait-cycle angular speed (rad/s). Zero when standing still. */
export function stepRate(speed: number): number {
  if (speed < 0.02) return 0
  const u = gaitBlend(speed)
  return u <= 1 ? 3.4 + 2.25 * u : 5.65 + 3.15 * (u - 1)
}

/** Advance the gait phase; keeps it inside [0, 2π). */
export function advancePhase(phase: number, speed: number, dt: number): number {
  const next = (phase + stepRate(speed) * dt) % TAU
  return next < 0 ? next + TAU : next
}

/** Every dozen seconds or so she breaks into a wide smile for a moment when she stands still. Returns 0..1. */
export function smileAmount(time: number, still: number): number {
  const t = (time + 8) % 13
  const rise = Math.min(Math.max(t / 0.5, 0), 1)
  const fall = Math.min(Math.max((3.6 - t) / 0.8, 0), 1)
  const w = Math.min(rise, fall)
  return 0.03 + 0.03 * Math.sin(time * 0.31) + 0.85 * still * w * w * (3 - 2 * w)
}

/** Deterministic blink: roughly every 3–5 seconds, lasting ~0.18 s. Returns 0..1. */
export function blinkAmount(time: number): number {
  const period = 3.6
  const index = Math.floor(time / period)
  const hash = Math.abs(Math.sin(index * 127.1 + 311.7) * 43758.5453) % 1
  const start = 0.5 + hash * 2.2
  const d = time - index * period - start
  const length = 0.18
  if (d < 0 || d > length) return 0
  return Math.sin((d / length) * Math.PI)
}

/** Height of the ankle above the ground for a leg, from hip swing and knee flexion. */
export function ankleHeight(thigh: number, knee: number): number {
  return RIG.hipY - RIG.thigh * Math.cos(thigh) - RIG.shin * Math.cos(thigh - knee)
}

function solveLeg(out: LegPose, p: number, hipAmp: number, kneeBase: number, kneeSwing: number) {
  const a = hipAmp * Math.sin(p)
  const swing = Math.max(0, Math.cos(p + 0.35))
  const k = kneeBase + kneeSwing * Math.pow(swing, 1.6)
  out.thigh = a
  out.knee = k
  out.foot = 0.75 * (a - k)
}

/**
 * Fill `pose` for the given speed (m/s), gait phase (rad) and clock time (s).
 * The body is lowered each frame so the lowest foot just touches the ground, which gives the
 * natural walking bob for free; running adds a flight lift on top. Feet never sink below y = 0.
 */
export function solvePose(pose: Pose, speed: number, phase: number, time: number): Pose {
  const u = gaitBlend(speed)
  const runW = smooth(u - 1)
  const idleW = 1 - smooth(u / 0.7)

  const hipAmp = mix3(0, 0.36, 0.62, u)
  const kneeBase = mix3(0, 0.06, 0.3, u)
  const kneeSwing = mix3(0, 0.62, 1.25, u)
  const armAmp = mix3(0, 0.34, 0.62, u)
  const elbowBase = mix3(0.16, 0.2, 1.35, u)
  const elbowSwing = mix3(0, 0.45, 0.35, u)
  const abduct = mix3(0.04, 0.05, 0.03, u)
  const lean = mix3(0, 0.03, 0.2, u)
  const hipsTwist = mix3(0, 0.09, 0.2, u)
  const sway = mix3(0, 0.022, 0.01, u)
  const rollAmp = mix3(0, 0.03, 0.05, u)

  const sinP = Math.sin(phase)
  const cosP = Math.cos(phase)

  // Right leg leads the cycle, left leg is half a cycle behind.
  solveLeg(pose.legR, phase, hipAmp, kneeBase, kneeSwing)
  solveLeg(pose.legL, phase + Math.PI, hipAmp, kneeBase, kneeSwing)

  // Arms swing against the leg on the same side.
  const pitchR = -armAmp * sinP
  const pitchL = armAmp * sinP
  const norm = (pitch: number) => (armAmp > 1e-4 ? pitch / armAmp : 0)
  const breathe = Math.sin(time * 1.9)
  pose.armR.pitch = pitchR + idleW * 0.02 * breathe
  pose.armL.pitch = pitchL - idleW * 0.02 * breathe
  pose.armR.elbow = elbowBase + elbowSwing * (0.5 + 0.5 * norm(pitchR))
  pose.armL.elbow = elbowBase + elbowSwing * (0.5 + 0.5 * norm(pitchL))
  pose.armR.abduct = abduct
  pose.armL.abduct = abduct

  // Ground contact: drop the body until the lowest ankle is at standing height, then add lift.
  const lowest = Math.min(
    ankleHeight(pose.legL.thigh, pose.legL.knee),
    ankleHeight(pose.legR.thigh, pose.legR.knee),
  )
  const lift = runW * 0.055 * (0.5 - 0.5 * Math.cos(2 * phase))
  pose.bodyY = RIG.ankleY - lowest + lift
  pose.bodyX = sway * cosP + idleW * 0.006 * Math.sin(time * 0.45)

  pose.recline = 0
  pose.hipsYaw = hipsTwist * sinP
  pose.torsoYaw = -0.9 * hipsTwist * sinP
  pose.torsoPitch = lean + idleW * 0.008 * breathe
  pose.torsoRoll = -rollAmp * cosP + idleW * 0.012 * Math.sin(time * 0.45)

  // Head stays level against the torso motion, plus a slow idle look-around.
  pose.headYaw = -0.8 * pose.torsoYaw + idleW * 0.1 * Math.sin(time * 0.37)
  pose.headPitch = -0.9 * lean + idleW * 0.03 * Math.sin(time * 0.53 + 1)
  pose.headRoll = -0.8 * pose.torsoRoll
  pose.blink = blinkAmount(time)
  pose.smile = smileAmount(time, idleW)

  // Coat hem: flare and tilt so the leading knee never pokes through the fabric.
  const maxFwd = Math.max(pose.legL.thigh, pose.legR.thigh, 0)
  const reach = Math.max(Math.abs(pose.legL.thigh), Math.abs(pose.legR.thigh))
  pose.skirtFlare = 1 + SKIRT_FLARE_MAX * clamp((reach - 0.28) / 0.34, 0, 1)
  pose.skirtPitch = 0.35 * maxFwd
  pose.skirtRoll = -0.5 * pose.torsoRoll + 0.012 * Math.sin(time * 0.9) * idleW

  pose.bagRoll = mix3(0, 0.08, 0.18, u) * Math.sin(phase + 0.8) + 0.01 * Math.sin(time * 1.1)
  pose.bagPitch = mix3(0, 0.05, 0.14, u) * Math.cos(2 * phase + 0.3)

  return pose
}
