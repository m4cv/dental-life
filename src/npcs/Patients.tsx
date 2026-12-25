import { Suspense } from 'react'
import { DENTAL_UNITS, FLOOR_Y, HER_UNIT } from '@/university/uniLayout'
import { patientLook, useCaseStore } from '@/state/useCaseStore'
import { usePlayerStore } from '@/state/usePlayerStore'
import { usePeople } from './people'

/** The patients of the other students: one at each unit where a student sits. */
const OTHERS = [
  { unit: 'unit-r1-c0', look: 'abaya' },
  { unit: 'unit-r2-c1', look: 'man' },
] as const
const UNITS = OTHERS.flatMap((o) => {
  const u = DENTAL_UNITS.find((d) => d.id === o.unit)
  return u ? [{ ...o, u }] : []
})

function Lying({ look, x, z }: { look: string; x: number; z: number }) {
  const model = usePeople().get(`recline-${look}`)
  if (!model) return null
  return <mesh geometry={model.geometry} material={model.material} position={[x, FLOOR_Y + 0.585, z + 0.2]} scale={model.scale} castShadow receiveShadow />
}

function All() {
  const mine = useCaseStore(patientLook)
  const near = usePlayerStore((s) => Math.hypot(s.x - HER_UNIT.x, s.z - HER_UNIT.z) < 40)
  if (!near) return null
  return (
    <>
      {mine && <Lying look={mine} x={HER_UNIT.x} z={HER_UNIT.z} />}
      {UNITS.map((o) => <Lying key={o.unit} look={o.look} x={o.u.x} z={o.u.z} />)}
    </>
  )
}

/** The people lying in the dental chairs. */
export function Patients() {
  return (
    <Suspense fallback={null}>
      <All />
    </Suspense>
  )
}
