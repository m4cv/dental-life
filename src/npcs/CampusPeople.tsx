import { Suspense, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PlaneGeometry, type Group } from 'three'
import { FLOOR_Y, UNI_PEOPLE } from '@/university/uniLayout'
import { contactMaterial } from '@/environment/surface'
import { usePeople } from './people'

/** Beyond this distance from the camera a person is not drawn (walls or haze hide them anyway). */
const SEE = 48
/** Beyond this distance a person casts no shadow. */
const SHADOW = 16
const CONTACT = contactMaterial(0.5)
const PATCH = new PlaneGeometry(0.75, 0.75)

function People() {
  const models = usePeople()
  const group = useRef<Group>(null)
  const clock = useRef(1)

  useFrame(({ camera }, delta) => {
    clock.current += delta
    if (clock.current < 0.3) return
    clock.current = 0
    group.current?.children.forEach((o) => {
      const d = Math.hypot(o.position.x - camera.position.x, o.position.z - camera.position.z)
      o.visible = d < SEE
      o.castShadow = d < SHADOW
    })
  })

  return (
    <group ref={group}>
      {UNI_PEOPLE.map((p) => {
        const model = models.get(`p${p.look}-${p.pose}`)
        if (!model) return null
        // small differences in height, so two people with the same look are not twins
        const tall = 1 + (((p.id.charCodeAt(p.id.length - 1) * 7) % 7) - 3) * 0.008
        return (
          <mesh
            key={p.id}
            geometry={model.geometry}
            material={model.material}
            position={[p.x, FLOOR_Y, p.z]}
            rotation={[0, p.heading, 0]}
            scale={model.scale * (p.pose === 'sit' ? 1 : tall)}
            visible={false}
            receiveShadow
          >
            <mesh geometry={PATCH} material={CONTACT} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014 / model.scale, p.pose === 'sit' ? 0.2 / model.scale : 0]} scale={1 / model.scale} />
          </mesh>
        )
      })}
    </group>
  )
}

/** The people of the university (guard, lecturer, students, the clinic's doctor …), where uniLayout.ts puts them. */
export function CampusPeople() {
  return (
    <Suspense fallback={null}>
      <People />
    </Suspense>
  )
}

usePeople.preload()
