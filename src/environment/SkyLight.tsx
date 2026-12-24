import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PMREMGenerator } from 'three'
import { HORIZON, skyTexture } from './skyTexture'

export interface SkyLightProps {
  /** Direction of the sun: the bright side of the sky (the same as the sun light's offset). */
  sun: readonly [number, number, number]
  /** How strongly the sky lights things, outdoors and under a roof. */
  outdoors?: number
  indoors?: number
  /** True while the camera's subject is under a roof (read every frame). */
  inside?: () => boolean
  fog?: readonly [number, number]
}

/** The sky: background, light from all sides, and the haze at the end of the street. */
export function SkyLight({ sun, outdoors = 0.85, indoors = 0.5, inside, fog = [45, 190] }: SkyLightProps) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const now = useRef(inside?.() ? indoors : outdoors)

  useEffect(() => {
    const sky = skyTexture(sun)
    const pmrem = new PMREMGenerator(gl)
    const bounce = skyTexture(sun, 256, true)
    const env = pmrem.fromEquirectangular(bounce)
    bounce.dispose()
    scene.background = sky
    scene.environment = env.texture
    pmrem.dispose()
    return () => {
      scene.background = null
      scene.environment = null
      sky.dispose()
      env.dispose()
    }
  }, [gl, scene, sun])

  useFrame((_, delta) => {
    const goal = inside?.() ? indoors : outdoors
    now.current += (goal - now.current) * (1 - Math.exp(-3 * Math.min(delta, 0.1)))
    scene.environmentIntensity = now.current
  })

  return <fog attach="fog" args={[HORIZON, fog[0], fog[1]]} />
}
