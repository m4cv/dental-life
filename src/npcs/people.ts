// The other people of the game: public/assets/npcs/people.glb, built by tools/people/build_people.py from the same CC0 human
// body as the student. Each person is ONE static mesh, already standing or seated, named after the `look` and `pose` of
// uniLayout.ts (p2-sit, p1-stand …); `driver` is the student at the steering wheel.
import type { BufferGeometry, Material, Mesh, Object3D } from 'three'
import { useLoader } from '@react-three/fiber'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'

export const PEOPLE_MODEL_URL = `${import.meta.env.BASE_URL}assets/npcs/people.glb`

export interface PersonMesh {
  geometry: BufferGeometry
  material: Material
  scale: number
}

export function usePeople(): Map<string, PersonMesh> {
  const gltf: GLTF = useLoader(GLTFLoader, PEOPLE_MODEL_URL)
  const out = new Map<string, PersonMesh>()
  gltf.scene.traverse((o: Object3D) => {
    const mesh = o as Mesh
    if (mesh.isMesh) out.set(o.name, { geometry: mesh.geometry, material: mesh.material as Material, scale: o.scale.x })
  })
  return out
}
usePeople.preload = () => useLoader.preload(GLTFLoader, PEOPLE_MODEL_URL)
