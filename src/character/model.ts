// The student's 3D model: public/assets/character/player.glb, built by tools/people/build_player.py from MakeHuman's CC0 body
// (a real human head, hands and feet) with clothes tailored on it. One skinned model of about 49,000 triangles in a few draws.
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
  /** The face, with its morphs: 0 = blink, 1 = smile, 2 = open mouth. */
  face: SkinnedMesh
  mask: Object3D
  gloves: { L: Object3D; R: Object3D }
  /** A part by name: cloth, coat, pins, strap, bag, skin, eyes, mask, gloveL, gloveR. */
  part: (name: string) => SkinnedMesh
  /** Everything with the seated shape (morph 0): the coat and what is sewn on it, the strap. */
  seated: SkinnedMesh[]
  /** The colour of the coat: white, or that of the dress she wears at home. */
  coatColor: (color: string) => void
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
    mesh.castShadow = ['cloth', 'coat', 'bag', 'skin'].includes(o.name)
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
  const gloves = { L: mesh('gloveL'), R: mesh('gloveR') }
  const coat = mesh('coat')
  const coatMaterial = (coat.material as MeshStandardMaterial).clone()
  coat.material = coatMaterial
  // the badges belong to the white coat, not to the dress she wears at home
  const pins = meshes.get('pins')
  const coatColor = (c: string) => {
    coatMaterial.color.set(c)
    if (pins) pins.visible = coat.visible && c === '#ffffff'
  }
  mask.visible = false
  gloves.L.visible = false
  gloves.R.visible = false
  return { root, bone, hipY: bone('hips').position.y, face: mesh('skin'), mask, gloves, part: mesh, seated: [coat, mesh('strap'), ...(pins ? [pins] : [])], coatColor }
}
