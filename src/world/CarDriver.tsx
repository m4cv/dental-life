import { Suspense, useEffect, useMemo } from 'react'
import { Mesh } from 'three'
import { usePeople } from '@/npcs/people'
import type { CarModel } from '@/vehicle/buildCar'

/** Her seated model is made with the hips at 54 cm; on the car's higher floor that puts her eyes just under the top of the windscreen. */
const SEAT = { y: 0.24, z: -0.22, scale: 0.9 } as const

function Seated({ car }: { car: CarModel }) {
  const people = usePeople()
  const mesh = useMemo(() => {
    const model = people.get('driver')
    if (!model) return null
    const m = new Mesh(model.geometry, model.material)
    m.scale.setScalar(model.scale * SEAT.scale)
    m.position.set(0, SEAT.y, SEAT.z)
    return m
  }, [people])
  useEffect(() => {
    if (!mesh) return
    car.driver.add(mesh)
    return () => {
      car.driver.remove(mesh)
    }
  }, [car, mesh])
  return null
}

/** Puts her behind the wheel of the car (seen through the glass while she drives). */
export function CarDriver({ car }: { car: CarModel }) {
  return (
    <Suspense fallback={null}>
      <Seated car={car} />
    </Suspense>
  )
}
