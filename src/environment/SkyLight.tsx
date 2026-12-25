import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, Fog, PMREMGenerator, type CanvasTexture, type WebGLRenderTarget } from 'three'
import { daylight, type SkyId } from './daytime'
import { setGlow } from './glow'
import { HORIZON, skyTexture } from './skyTexture'

export interface SkyLightProps {
  /** Direction of the sun: the bright side of the sky (the same as the sun light's offset). Used when there is no clock. */
  sun: readonly [number, number, number]
  /** How strongly the sky lights things, outdoors and under a roof. */
  outdoors?: number
  indoors?: number
  /** True while the camera's subject is under a roof (read every frame). */
  inside?: () => boolean
  fog?: readonly [number, number]
  /** The clock (minutes since midnight): with it the sky goes from morning to night. */
  minutes?: () => number
}

/** The sky: background, light from all sides, and the haze at the end of the street. */
export function SkyLight({ sun, outdoors = 0.85, indoors = 0.5, inside, fog = [45, 190], minutes }: SkyLightProps) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const now = useRef(inside?.() ? indoors : outdoors)
  const skies = useRef(new Map<SkyId, { sky: CanvasTexture; env: WebGLRenderTarget }>())
  const shown = useRef<SkyId | null>(null)
  const haze = useRef(new Color(HORIZON))

  const show = (id: SkyId) => {
    let s = skies.current.get(id)
    if (!s) {
      // each sky is drawn once, when it is first needed
      const dir = id === 'day' ? sun : id === 'gold' ? ([-24, 4, 6] as const) : ([-10, 20, -8] as const)
      const pmrem = new PMREMGenerator(gl)
      const bounce = skyTexture(dir, 256, true, id)
      s = { sky: skyTexture(dir, 1024, false, id), env: pmrem.fromEquirectangular(bounce) }
      bounce.dispose()
      pmrem.dispose()
      skies.current.set(id, s)
    }
    scene.background = s.sky
    scene.environment = s.env.texture
    shown.current = id
  }

  useEffect(() => {
    const made = skies.current
    show(minutes ? daylight(minutes()).sky : 'day')
    return () => {
      scene.background = null
      scene.environment = null
      shown.current = null
      made.forEach((s) => {
        s.sky.dispose()
        s.env.dispose()
      })
      made.clear()
      setGlow(0)
    }
  }, [gl, scene, sun])

  useFrame((_, delta) => {
    const k = 1 - Math.exp(-3 * Math.min(delta, 0.1))
    const d = minutes ? daylight(minutes()) : null
    if (d && d.sky !== shown.current) show(d.sky)
    const goal = d ? (inside?.() ? d.indoors : d.outdoors) : inside?.() ? indoors : outdoors
    now.current += (goal - now.current) * k
    scene.environmentIntensity = now.current
    if (d) {
      setGlow(d.lamps)
      if (scene.fog instanceof Fog) scene.fog.color.lerp(haze.current.set(d.fog), k)
    }
  })

  return <fog attach="fog" args={[HORIZON, fog[0], fog[1]]} />
}
