// Plays a script from choreo.ts on the character: arms to their points, things into and out of the hands, clothes on.
import { Euler, Group, Matrix4, Quaternion, Vector3, type Object3D } from 'three'
import type { CharacterModel, Side } from '../character/model'
import { useClinicStore } from '../state/useClinicStore'
import { useRoutineStore } from '../state/useRoutineStore'
import { gripOffset, handRotation, solveArm } from './armIk'
import { BAG_AT, BREAKFAST, COAT_AT, GLOVE_ON, NOTEBOOK_AT, TOOTHBRUSH, sample, scriptOf, type HandKey, type Point, type PropId, type PropKey, type Script } from './choreo'
import { live } from './live'
import { createProps, disposeProps } from './props'

/** The middle of her lips, in the head joint's frame. */
const MOUTH = new Vector3(0, 0.001, 0.112)

type Pose = { pos: Vector3; rot: Quaternion }
const pose = (): Pose => ({ pos: new Vector3(), rot: new Quaternion() })
const quat = (x: number, y: number, z: number) => new Quaternion().setFromEuler(new Euler(x, y, z))

/** Where each thing waits, and how it is turned there. */
const REST: Partial<Record<PropId, Pose>> = {
  toothbrush: { pos: new Vector3(TOOTHBRUSH[0], TOOTHBRUSH[1] - 0.02, TOOTHBRUSH[2]), rot: quat(0.12, 0.4, 0.16) },
  bread: { pos: new Vector3(...BREAKFAST.bread), rot: quat(0, 0.5, 0) },
  cup: { pos: new Vector3(...BREAKFAST.cup), rot: quat(0, 2.6, 0) },
  notebook: { pos: new Vector3(...NOTEBOOK_AT), rot: quat(0, 0.12, 0) },
  bag: { pos: new Vector3(...BAG_AT), rot: quat(0, Math.PI, 0) },
  coat: { pos: new Vector3(...COAT_AT), rot: quat(0, (3 * Math.PI) / 2 - 0.45, 0) },
}
/** How a thing lies in a hand: its place from the grip and its turn, in the hand's own frame (left; mirrored for the right). */
const HELD: Partial<Record<PropId, { pos: [number, number, number]; rot: Quaternion }>> = {
  toothbrush: { pos: [0, 0, 0.01], rot: quat(Math.PI / 2, 0, 0) },
  cup: { pos: [-0.018, 0, 0], rot: quat(Math.PI / 2, 0, 0) },
  bread: { pos: [-0.006, -0.016, 0.004], rot: quat(0, 0, Math.PI / 2) },
  notebook: { pos: [0, -0.052, 0], rot: quat(0, 0, -Math.PI / 2) },
  pen: { pos: [0, -0.004, 0.0], rot: quat(0.75, 0, 0) },
  mask: { pos: [0, -0.05, 0], rot: quat(-0.6, 0, 0) },
  gloveL: { pos: [0, -0.07, 0], rot: quat(0, 0, 0) },
  gloveR: { pos: [0, -0.07, 0], rot: quat(0, 0, 0) },
}
/** Held between both hands: where from the middle of the two grips (in her frame), and turned how. */
const BETWEEN: Partial<Record<PropId, { pos: [number, number, number]; turn: number }>> = {
  bag: { pos: [0, -0.06, 0], turn: Math.PI / 2 },
  coat: { pos: [0, -0.02, 0.03], turn: 0 },
  mask: { pos: [0, 0, 0.03], turn: 0 },
  suds: { pos: [0, 0, 0], turn: 0 },
}
/** Which things are fingertip things. */
const TIP: ReadonlySet<PropId> = new Set(['bread', 'notebook', 'pen', 'mask', 'gloveL', 'gloveR'])
/** What stays to be seen when nothing is going on, and until which step of the morning. */
const LEFT_OUT: Partial<Record<PropId, 'eat' | 'pack' | 'dress' | 'always'>> = { toothbrush: 'always', cup: 'always', bread: 'eat', notebook: 'pack', bag: 'pack', coat: 'dress' }

/** The dress she wears at home, before the lab coat: the same cut in sage green. */
const HOME_DRESS = '#e3a4b2'

export interface Performer {
  /** The loose things; belongs in the scene, not on her. */
  group: Group
  /** Extra bend of the back, nod and turn of the head, for the pose solver. */
  posture: () => { lean: number; nod: number; turn: number; sit: number; bed: number; lie: number; shut: number; glad: number } | null
  /** After the pose is on the skeleton: arms, fingers' curl, things and clothes. */
  update: (root: Object3D, time: number, dt: number) => void
  curl: { L: number; R: number }
  dispose: () => void
}

export function createPerformer(m: CharacterModel, home: boolean): Performer {
  const props = createProps(m)
  const group = new Group()
  for (const [id, g] of Object.entries(props)) {
    g.visible = false
    g.name = `prop-${id}`
    group.add(g)
  }
  const shared = new Set(['coat', 'bag', 'mask', 'gloveL', 'gloveR'].map((n) => m.part(n).geometry))
  const curl = { L: 0, R: 0 }
  const headQ = new Quaternion()
  const rootQ = new Quaternion()
  const rootM = new Matrix4()
  const grip = { L: pose(), R: pose() }
  const a = pose()
  const b = pose()
  const v1 = new Vector3()
  const v2 = new Vector3()
  const q1 = new Quaternion()
  const q2 = new Quaternion()

  const place = (pt: Point, out: Vector3): Vector3 => {
    if ('w' in pt) return out.set(...pt.w)
    if ('l' in pt) return out.set(...pt.l).applyMatrix4(rootM)
    const head = m.bone('head')
    head.getWorldQuaternion(headQ)
    return head.getWorldPosition(out).add(v2.set(pt.m[0], pt.m[1], pt.m[2]).add(MOUTH).applyQuaternion(headQ))
  }

  const reach = (side: Side, keys: HandKey[] | undefined, p: number, shake: readonly [number, number, number] | undefined) => {
    curl[side] = 0
    if (!keys?.length) return
    let i = keys.findIndex((k) => k.p > p)
    if (i === 0) i = 1
    const k1 = i < 0 ? keys[keys.length - 1] : keys[i]
    const k0 = i < 0 ? k1 : keys[i - 1]
    let t = k1 === k0 ? 1 : Math.min(1, Math.max(0, (p - k0.p) / (k1.p - k0.p)))
    t = t * t * (3 - 2 * t)
    curl[side] = (k0.curl ?? 0) + ((k1.curl ?? 0) - (k0.curl ?? 0)) * t
    if (!k0.at && !k1.at) return
    const from = k0.at ? k0 : k1
    const to = k1.at ? k1 : k0
    const weight = k0.at && k1.at ? 1 : k0.at ? 1 - t : t
    const u = k0.at && k1.at ? t : 0
    const turned = (k: HandKey, out: Quaternion) => handRotation(side, k.f ?? [0, -1, 0], k.palm ?? (side === 'L' ? [-1, 0, 0] : [1, 0, 0]), rootQ, out)
    turned(from, q1).slerp(turned(to, q2), u)
    place(from.at as Point, a.pos)
    place(to.at as Point, b.pos)
    v1.copy(a.pos).lerp(b.pos, u)
    // hands move in a slight arc, not along a ruler
    if (k0.at && k1.at) v1.y += Math.sin(Math.PI * u) * Math.min(0.03, a.pos.distanceTo(b.pos) * 0.1)
    if (shake) v1.add(v2.set(...shake).applyQuaternion(rootQ))
    solveArm(m, side, v1, q1, !!to.tip, weight)
  }

  const held = (id: PropId, key: PropKey, out: Pose): boolean => {
    const { where } = key
    if (where === 'gone') return false
    if (where === 'rest') {
      const r = REST[id]
      if (!r) return false
      out.pos.copy(r.pos)
      out.rot.copy(r.rot)
      return true
    }
    if (where === 'L' || where === 'R') {
      const h = HELD[id]
      const bone = m.bone(`hand${where}`)
      bone.getWorldQuaternion(out.rot)
      gripOffset(where, TIP.has(id), v1)
      if (h) v1.add(v2.set(where === 'L' ? h.pos[0] : -h.pos[0], h.pos[1], h.pos[2]))
      bone.getWorldPosition(out.pos).add(v1.applyQuaternion(out.rot))
      if (h) out.rot.multiply(h.rot)
      return true
    }
    if (where === 'both') {
      const h = BETWEEN[id] ?? { pos: [0, 0, 0], turn: 0 }
      for (const s of ['L', 'R'] as const) {
        const bone = m.bone(`hand${s}`)
        bone.getWorldQuaternion(grip[s].rot)
        bone.getWorldPosition(grip[s].pos).add(gripOffset(s, TIP.has(id), v1).applyQuaternion(grip[s].rot))
      }
      out.pos.copy(grip.L.pos).lerp(grip.R.pos, 0.5).add(v1.set(...(h.pos as [number, number, number])).applyQuaternion(rootQ))
      out.rot.copy(rootQ).multiply(q1.setFromEuler(new Euler(0, h.turn, 0)))
      return true
    }
    place(where, out.pos)
    out.rot.copy(rootQ)
    return true
  }

  const putProps = (s: Script | undefined, p: number, seconds: number) => {
    const done = useRoutineStore.getState().routine.done
    for (const [name, g] of Object.entries(props)) {
      const id = name as PropId
      const keys = s?.props?.[id]
      if (!keys) {
        const until = LEFT_OUT[id]
        const r = REST[id]
        g.visible = home && !!until && !!r && (until === 'always' || !done.includes(until))
        if (g.visible && r) {
          g.position.copy(r.pos)
          g.quaternion.copy(r.rot)
          g.scale.setScalar(1)
        }
        continue
      }
      let i = keys.length - 1
      while (i > 0 && keys[i].p > p) i--
      g.visible = held(id, keys[i], a)
      if (!g.visible) continue
      // a quarter of a second to settle into the hand (or back on its place)
      const since = ((p - keys[i].p) * seconds) / 0.25
      if (i > 0 && since < 1 && held(id, keys[i - 1], b)) {
        b.pos.lerp(a.pos, since)
        b.rot.slerp(a.rot, since)
        g.position.copy(b.pos)
        g.quaternion.copy(b.rot)
      } else {
        g.position.copy(a.pos)
        g.quaternion.copy(a.rot)
      }
      g.scale.setScalar(Math.max(0.01, sample(s.size?.[id], p, 1)))
    }
  }

  const wear = (s: Script | undefined, p: number) => {
    const { prep } = useClinicStore.getState()
    const on = (id: string) => live.id === id && p >= (s?.wornAt ?? 1)
    m.mask.visible = prep.includes('mask') || on('mask')
    const both = prep.includes('gloves')
    m.gloves.L.visible = both || (live.id === 'gloves' && p >= GLOVE_ON.L)
    m.gloves.R.visible = both || (live.id === 'gloves' && p >= GLOVE_ON.R)
    const done = useRoutineStore.getState().routine.done
    m.coatColor(home && !done.includes('dress') && !on('dress') ? HOME_DRESS : '#ffffff')
    const bag = !home || done.includes('pack') || on('pack')
    m.part('bag').visible = bag
    m.part('strap').visible = bag
  }

  return {
    group,
    curl,
    posture: () => {
      const s = scriptOf(live.id)
      if (!s) return null
      return { lean: sample(s.lean, live.p), nod: sample(s.nod, live.p), turn: sample(s.turn, live.p), sit: sample(s.sit, live.p), bed: sample(s.bed, live.p), lie: sample(s.lie, live.p), shut: sample(s.shut, live.p), glad: sample(s.glad, live.p) }
    },
    update: (root, time) => {
      const s = scriptOf(live.id)
      if (s) {
        root.updateWorldMatrix(true, true)
        root.getWorldQuaternion(rootQ)
        rootM.copy(root.matrixWorld)
        const shake = s.shake?.(live.p, time)
        reach('L', s.L, live.p, shake?.L)
        reach('R', s.R, live.p, shake?.R)
      } else {
        curl.L = curl.R = 0
      }
      const morph = m.face.morphTargetInfluences
      if (morph) morph[2] = s ? sample(s.mouth, live.p) * 0.55 : 0
      putProps(s, live.p, live.seconds)
      wear(s, live.p)
    },
    dispose: () => disposeProps(props, shared),
  }
}
