// The things she takes in her hands, built from code like the furniture. Each is modelled around the place where it is held, with
// its long axis up (+y): in a closed hand that axis runs out past the thumb.
import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector2, type BufferGeometry, type Material, type Object3D } from 'three'
import { softBox } from '../home/sceneBuilder.ts'
import type { CharacterModel } from '../character/model'
import type { PropId } from './choreo'

const mat = (color: string, roughness = 0.6, extra: Partial<MeshStandardMaterial> = {}) => new MeshStandardMaterial({ color, roughness, ...extra } as object)
const part = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): Mesh => {
  const o = new Mesh(g, m)
  o.position.set(x, y, z)
  o.rotation.set(rx, ry, rz)
  o.castShadow = true
  return o
}
const group = (...parts: Object3D[]) => {
  const g = new Group()
  g.add(...parts)
  return g
}

/** A small notebook lying flat: 14.5 cm × 10.5 cm, spine on the left. */
export function notebook(open = false): Group {
  const cover = mat('#d77f9a', 0.6)
  const paper = mat('#faf6ec', 0.9)
  if (open) {
    const ink = mat('#8fa3bf', 0.9)
    const g = group(part(softBox(0.3, 0.008, 0.2, 0.003), cover), part(softBox(0.142, 0.008, 0.19, 0.003), paper, -0.073, 0.007, 0), part(softBox(0.142, 0.008, 0.19, 0.003), paper, 0.073, 0.007, 0))
    for (const x of [-0.073, 0.073]) for (let i = 0; i < 9; i++) g.add(part(new BoxGeometry(0.118 - ((i * 7) % 4) * 0.012, 0.0006, 0.0016), ink, x, 0.0114, 0.078 - i * 0.0185))
    return g
  }
  return group(part(softBox(0.145, 0.005, 0.105, 0.002), cover, 0, -0.007, 0), part(softBox(0.138, 0.01, 0.099, 0.002), paper), part(softBox(0.145, 0.005, 0.105, 0.002), cover, 0, 0.007, 0), part(softBox(0.01, 0.018, 0.105, 0.003), cover, -0.07, 0, 0))
}

/** A round bread, torn: about 9 cm. */
function bread(): Group {
  const crust = mat('#c98d4b', 0.85)
  const crumb = mat('#f0dcb0', 0.95)
  const top = part(new SphereGeometry(0.045, 20, 12), crust)
  top.scale.set(1, 0.5, 0.8)
  const inside = part(new SphereGeometry(0.041, 16, 10), crumb, -0.007, -0.004, 0)
  inside.scale.set(1, 0.42, 0.8)
  return group(top, inside)
}

function cup(): Group {
  const china = mat('#f7f5f0', 0.2)
  const gold = mat('#c9a24a', 0.3, { metalness: 0.8 })
  const tea = mat('#8a4414', 0.12)
  const wall = [[0.0, -0.042], [0.024, -0.042], [0.03, -0.036], [0.037, 0.0], [0.04, 0.042], [0.0375, 0.042], [0.034, 0.0], [0.026, -0.034], [0, -0.034]].map(([x, y]) => new Vector2(x, y))
  return group(part(new LatheGeometry(wall, 28), china), part(new TorusGeometry(0.0388, 0.0012, 6, 28), gold, 0, 0.041, 0, Math.PI / 2), part(new CylinderGeometry(0.036, 0.034, 0.002, 24), tea, 0, 0.022, 0), part(new TorusGeometry(0.018, 0.004, 8, 18), china, 0.05, 0, 0))
}

function toothbrush(): Group {
  const handle = mat('#3aa0b8', 0.35)
  return group(part(softBox(0.011, 0.15, 0.008, 0.003), handle, 0, 0.012, 0), part(softBox(0.011, 0.03, 0.006, 0.002), handle, 0, 0.1, 0), part(softBox(0.01, 0.026, 0.011, 0.002), mat('#f4f8fa', 0.9), 0, 0.1, 0.008))
}

function bubbles(color: string, r: number, n: number): Group {
  const m = mat(color, 0.35)
  const g = new Group()
  for (let i = 0; i < n; i++) {
    const a = i * 2.4
    const d = r * Math.sqrt(i / n)
    g.add(part(new SphereGeometry(r * (0.3 + ((i * 37) % 10) / 38), 8, 6), m, Math.cos(a) * d, Math.sin(a) * d * 0.7, ((i * 13) % 7) * r * 0.05))
  }
  return g
}

/** Something she wears (the coat, the bag, the mask), as a loose thing: the same shape, moved so that `centre` is its middle. */
function loose(m: CharacterModel, name: string, centre: [number, number, number], color?: string): Group {
  const worn = m.part(name)
  const material = (worn.material as MeshStandardMaterial).clone()
  if (color) material.color.set(color)
  const o = new Mesh(worn.geometry, material)
  o.position.set(-centre[0], -centre[1], -centre[2])
  o.castShadow = true
  return group(o)
}

/** Where the worn bag and the coat's shoulders are in the model. */
const BAG_CENTRE: [number, number, number] = [-0.15, 0.8, 0.15]
export const COAT_CENTRE: [number, number, number] = [0, 1.3, 0]

export function createProps(m: CharacterModel): Record<PropId, Group> {
  const bag = new Group()
  const body = loose(m, 'bag', BAG_CENTRE)
  // on her hip it hangs turned to the side; here it faces forward
  body.rotation.y = 0.75
  const strap = part(new TorusGeometry(0.075, 0.006, 8, 24, Math.PI), mat('#d9a99f', 0.7), 0, 0.055, 0)
  bag.add(body, strap)
  const coat = loose(m, 'coat', COAT_CENTRE)
  coat.children[0].scale.z = 0.4
  const mask = loose(m, 'mask', [0, 1.45, 0.135])
  const glove = (side: 'L' | 'R') => {
    const g = loose(m, `glove${side}`, [side === 'L' ? 0.23 : -0.23, 0.76, 0.05])
    g.children[0].scale.set(0.5, 0.9, 0.9)
    return g
  }
  const pen = group(part(new CylinderGeometry(0.004, 0.004, 0.12, 10), mat('#24407c', 0.3), 0, 0.045, 0), part(new CylinderGeometry(0.004, 0.0008, 0.016, 10), mat('#c9ced2', 0.3, { metalness: 0.7 }), 0, -0.023, 0))
  return { toothbrush: toothbrush(), foam: bubbles('#ffffff', 0.014, 14), bread: bread(), cup: cup(), notebook: notebook(), bag, coat, mask, pen, page: notebook(true), suds: bubbles('#f4fbff', 0.045, 34), gloveL: glove('L'), gloveR: glove('R') }
}

export function disposeProps(props: Record<PropId, Group>, shared: ReadonlySet<BufferGeometry>): void {
  for (const g of Object.values(props)) {
    g.traverse((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      if (!shared.has(mesh.geometry)) mesh.geometry.dispose()
      ;(mesh.material as Material).dispose()
    })
  }
}
