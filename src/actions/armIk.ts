// Two-bone arms: puts a hand at a point with a given direction, elbow hanging down and out like a person's.
import { Matrix4, Quaternion, Vector3, type Object3D } from 'three'
import type { CharacterModel, Side } from '../character/model'

const v = () => new Vector3()
const S = v(), T = v(), E = v(), W = v(), dir = v(), pole = v(), n = v(), tmp = v(), y = v(), x = v(), z = v()
const M = new Matrix4()
const q = () => new Quaternion()
const handW = q(), upperW = q(), foreW = q(), parentQ = q(), basis = q(), inv = q(), twist = q(), local = q(), rootQ = q()

/** From the wrist joint to the middle of the fist, and to the pinch of thumb and forefinger, for the left hand (mirrored in x for the right). */
export const GRIP = { fist: [-0.022, -0.088, 0.012], tip: [-0.053, -0.09, 0.037] } as const

export function gripOffset(side: Side, tip: boolean, out: Vector3): Vector3 {
  const g = tip ? GRIP.tip : GRIP.fist
  return out.set(side === 'L' ? g[0] : -g[0], g[1], g[2])
}

/** The world rotation of a hand whose fingers point along `f` and whose palm looks along `palm` (both in her frame, turned by `root`). */
export function handRotation(side: Side, f: readonly [number, number, number], palm: readonly [number, number, number], root: Quaternion, out: Quaternion): Quaternion {
  // at rest the fingers point down (-y) and the palm looks at the body: -x for the left hand, +x for the right
  y.set(-f[0], -f[1], -f[2]).normalize()
  x.set(palm[0], palm[1], palm[2]).multiplyScalar(side === 'L' ? -1 : 1)
  x.addScaledVector(y, -x.dot(y)).normalize()
  z.crossVectors(x, y)
  M.makeBasis(x, y, z)
  return out.setFromRotationMatrix(M).premultiply(root)
}

/** Rotation that takes the rest direction `rest` (with the elbow's hinge along x) to `to` with the hinge along `hinge`. */
function aim(rest: Vector3, to: Vector3, hinge: Vector3, out: Quaternion): Quaternion {
  y.copy(rest).normalize().negate()
  x.set(1, 0, 0).addScaledVector(y, -y.x).normalize()
  z.crossVectors(x, y)
  basis.setFromRotationMatrix(M.makeBasis(x, y, z)).invert()
  y.copy(to).normalize().negate()
  x.copy(hinge).addScaledVector(y, -hinge.dot(y)).normalize()
  z.crossVectors(x, y)
  return out.setFromRotationMatrix(M.makeBasis(x, y, z)).multiply(basis)
}

const setWorld = (o: Object3D, world: Quaternion, weight: number) => {
  o.parent?.getWorldQuaternion(parentQ)
  local.copy(parentQ).invert().multiply(world)
  o.quaternion.slerp(local, weight)
  o.updateWorldMatrix(false, true)
}

/** Moves the arm of `side` so that the grip lies at `target` (world) with the hand turned to `hand` (world). `weight` blends with the pose that is there. */
export function solveArm(m: CharacterModel, side: Side, target: Vector3, hand: Quaternion, tip: boolean, weight: number): void {
  if (weight <= 0.001) return
  const upper = m.bone(`upperArm${side}`)
  const fore = m.bone(`foreArm${side}`)
  const wrist = m.bone(`hand${side}`)
  m.root.getWorldQuaternion(rootQ)
  handW.copy(hand)
  gripOffset(side, tip, tmp).applyQuaternion(handW)
  W.copy(target).sub(tmp)
  upper.getWorldPosition(S)
  const a = fore.position.length()
  const b = wrist.position.length()
  dir.copy(W).sub(S)
  const d = Math.min(Math.max(dir.length(), 0.12), a + b - 0.004)
  dir.normalize()
  T.copy(S).addScaledVector(dir, d)
  // the elbow: down, outward and a little back
  pole.set(side === 'L' ? 0.55 : -0.55, -1, -0.35).applyQuaternion(rootQ)
  pole.addScaledVector(dir, -pole.dot(dir)).normalize()
  const c = (a * a + d * d - b * b) / (2 * d)
  E.copy(S).addScaledVector(dir, c).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - c * c)))
  // the hinge: at rest an arm that hangs down bends forward about -x
  tmp.copy(E).sub(S)
  y.copy(T).sub(E)
  n.crossVectors(tmp, y).normalize().negate()
  const hinge = n.clone()
  aim(fore.position, tmp.copy(E).sub(S), hinge, upperW)
  setWorld(upper, upperW, weight)
  aim(wrist.position, tmp.copy(T).sub(E), hinge, foreW)
  // the forearm takes half of the hand's turn about its own axis, as the two bones in it do
  inv.copy(foreW).invert().multiply(handW)
  dir.copy(wrist.position).normalize()
  const along = inv.x * dir.x + inv.y * dir.y + inv.z * dir.z
  twist.set(dir.x * along, dir.y * along, dir.z * along, inv.w)
  if (twist.lengthSq() > 1e-6) {
    twist.normalize()
    if (twist.w < 0) twist.set(-twist.x, -twist.y, -twist.z, -twist.w)
    foreW.multiply(q().slerp(twist, 0.5))
  }
  setWorld(fore, foreW, weight)
  setWorld(wrist, handW, weight)
}
