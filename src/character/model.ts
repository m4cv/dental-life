// The student's 3D model: public/assets/character/player.glb, built by tools/people/build_player.py from MakeHuman's CC0 body
// (a real human head, hands and feet) with clothes tailored on it. One skinned model of about 49,000 triangles in three draws.
import { Bone, FrontSide, type Material, type Mesh, type MeshStandardMaterial, type Object3D, type SkinnedMesh } from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { useLoader } from '@react-three/fiber'

export const PLAYER_MODEL_URL = `${import.meta.env.BASE_URL}assets/character/player.glb`

export const SIDES = ['L', 'R'] as const
export type Side = (typeof SIDES)[number]
export const FINGERS = ['index', 'middle', 'ring', 'pinky'] as const

export interface CharacterModel {
  root: Object3D
  /** A joint by name (hips, spine, chest, neck, head, eyeL, shoulderL, upperArmL, foreArmL, handL, index1L, thighL, shinL, footL …). */
  bone: (name: string) => Bone
  /** Where the hips stand in the model (m). */
  hipY: number
  /** The face, with its morphs: 0 = blink, 1 = smile. */
  face: SkinnedMesh
  /** The clothes; morph 0 lays the coat over her thighs when she sits. */
  cloth: SkinnedMesh
  mask: Object3D
  gloves: Object3D
}

export function usePlayerGltf(): GLTF {
  return useLoader(GLTFLoader, PLAYER_MODEL_URL)
}
usePlayerGltf.preload = () => useLoader.preload(GLTFLoader, PLAYER_MODEL_URL)

export function createCharacterModel(gltf: GLTF): CharacterModel {
  const root = clone(gltf.scene)
  const bones = new Map<string, Bone>()
  const meshes = new Map<string, SkinnedMesh>()
  root.traverse((o) => {
    if (o instanceof Bone) bones.set(o.name, o)
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    meshes.set(o.name, o as SkinnedMesh)
    // the bones carry her far from where the mesh was made: a culling test against the rest pose would make her vanish
    mesh.frustumCulled = false
    mesh.castShadow = o.name === 'cloth' || o.name === 'skin'
    mesh.receiveShadow = true
    const mat = mesh.material as Material
    mat.shadowSide = FrontSide
  })
  const bone = (name: string): Bone => {
    const b = bones.get(name)
    if (!b) throw new Error(`the character model has no joint "${name}"`)
    return b
  }
  const mesh = (name: string): SkinnedMesh => {
    const m = meshes.get(name)
    if (!m) throw new Error(`the character model has no part "${name}"`)
    return m
  }
  const eyes = mesh('eyes').material as MeshStandardMaterial
  eyes.envMapIntensity = 1.6
  const mask = mesh('mask')
  const gloves = mesh('gloves')
  mask.visible = false
  gloves.visible = false
  return { root, bone, hipY: bone('hips').position.y, face: mesh('skin'), cloth: mesh('cloth'), mask, gloves }
}
