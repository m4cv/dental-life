import { Suspense } from 'react'
import { STREET_SHOPS } from '@/life/places'
import { usePlayerStore } from '@/state/usePlayerStore'
import { usePeople } from './people'

const LOOKS = ['p3-stand', 'p1-stand', 'p6-stand']

function All() {
  const people = usePeople()
  const near = usePlayerStore((s) => Math.hypot(s.x - 66, s.z - 10) < 70)
  if (!near) return null
  return (
    <>
      {STREET_SHOPS.map((s, i) => {
        const m = people.get(LOOKS[i])
        return m && <mesh key={s.id} geometry={m.geometry} material={m.material} position={[64.6, 0, s.z + 0.95]} rotation={[0, Math.PI / 2 - 0.35, 0]} scale={m.scale} castShadow receiveShadow />
      })}
    </>
  )
}

/** The people who stand at the doors of the three shops. */
export function Shopkeepers() {
  return (
    <Suspense fallback={null}>
      <All />
    </Suspense>
  )
}
