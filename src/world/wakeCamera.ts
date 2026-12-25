import type { Camera } from 'three'
import { sample, type Track } from '@/actions/choreo'

// The camera of her waking up: from the foot of the bed towards her face, back as she sits up, and in front of her when she stands.
// At the end it swings round her into the place of the usual camera behind her.

type V = [Track, Track, Track]
const EYE: V = [
  [[0, 5.0], [0.34, 5.5], [0.5, 4.62], [0.68, 4.45], [0.82, 3.95], [0.96, 3.3]],
  [[0, 1.75], [0.34, 1.42], [0.5, 1.5], [0.68, 1.42], [0.96, 1.42]],
  [[0, -3.72], [0.34, -3.95], [0.5, -3.7], [0.68, -3.75], [0.82, -4.1], [0.96, -4.5]],
]
const LOOK: V = [
  [[0, 6.15], [0.34, 6.4], [0.5, 5.86], [0.68, 5.8], [0.83, 5.2], [0.95, 4.62]],
  [[0, 0.7], [0.34, 0.76], [0.5, 1.12], [0.68, 1.1], [0.83, 1.0], [0.95, 1.2]],
  [[0, -4.68], [0.95, -4.62]],
]
const at = (v: V, p: number): [number, number, number] => [sample(v[0], p), sample(v[1], p), sample(v[2], p)]

/** Mixes the film into the camera: `w` 1 = all of it, 0 = the usual camera, which stands in `camera` already, looking at her back. */
export function wakeCamera(camera: Camera, p: number, w: number, her: { x: number; z: number }, time: number): void {
  const eye = at(EYE, p)
  const look = at(LOOK, p)
  // a hand holds it: it is never quite still
  eye[1] += Math.sin(time * 0.7) * 0.008
  eye[0] += Math.sin(time * 0.5) * 0.008
  if (w < 1) {
    const k = w * w * (3 - 2 * w)
    const mix = (a: number, b: number) => b + (a - b) * k
    const { x, y, z } = camera.position
    const turn = (vx: number, vz: number) => Math.atan2(vx - her.x, vz - her.z)
    const a0 = turn(eye[0], eye[2])
    const a1 = turn(x, z)
    const diff = ((((a1 - a0) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI
    const angle = a0 + diff * (1 - k)
    const r = mix(Math.hypot(eye[0] - her.x, eye[2] - her.z), Math.hypot(x - her.x, z - her.z))
    eye[0] = her.x + Math.sin(angle) * r
    eye[1] = mix(eye[1], y)
    eye[2] = her.z + Math.cos(angle) * r
    look[0] = mix(look[0], her.x)
    look[1] = mix(look[1], 1.25)
    look[2] = mix(look[2], her.z)
  }
  camera.position.set(eye[0], eye[1], eye[2])
  camera.lookAt(look[0], look[1], look[2])
}
