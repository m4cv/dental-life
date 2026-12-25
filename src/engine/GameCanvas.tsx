import { useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { DEFAULT_QUALITY, GRAPHICS_PROFILES } from '@/config/graphics'
import { usePerf } from '@/state/usePerf'
import { useSettings } from '@/state/useSettings'
import { useAppStore } from '@/state/useAppStore'

/** Measures frame rate inside the render loop and publishes it twice a second. */
function FpsMeter() {
  const setFps = useAppStore((state) => state.setFps)
  const counter = useRef({ frames: 0, seconds: 0 })

  useFrame((_, delta) => {
    const c = counter.current
    c.frames += 1
    c.seconds += delta
    if (c.seconds >= 0.5) {
      setFps(Math.round(c.frames / c.seconds))
      c.frames = 0
      c.seconds = 0
    }
  })

  return null
}

/** Pixel ratios to fall back to, one after the other, when the phone cannot keep up. */
const STEPS = [1.5, 1.25, 1, 0.8] as const
/** Below this many frames a second, twice in a row, the picture gets a little coarser; it never flips back and forth. */
const TOO_SLOW = 27

/** Keeps the game smooth on slower phones: measures over three seconds and lowers the resolution one step at a time. */
function AdaptiveResolution() {
  const setDpr = useThree((s) => s.setDpr)
  const dpr = useThree((s) => s.viewport.dpr)
  const c = useRef({ frames: 0, seconds: 0, slow: 0, warm: 0 })
  useFrame((_, delta) => {
    const k = c.current
    // the first seconds load models and compile shaders: they say nothing about the phone
    k.warm += Math.min(delta, 0.5)
    if (k.warm < 5 || delta > 0.5) return
    k.frames += 1
    k.seconds += delta
    if (k.seconds < 3) return
    k.slow = k.frames / k.seconds < TOO_SLOW ? k.slow + 1 : 0
    k.frames = 0
    k.seconds = 0
    if (k.slow < 2) return
    k.slow = 0
    const next = STEPS.find((s) => s < dpr - 0.01)
    if (next) setDpr(next)
    // even the coarsest picture is too much: leave out what is nice but not needed
    else if (useSettings.getState().quality !== 'high') usePerf.setState({ weak: true })
  })
  return null
}

/**
 * The one place that owns the WebGL renderer. Everything 3D in the game is a child of this.
 * Settings come from the graphics profile so mobile performance can be tuned in one file.
 */
export function GameCanvas({ children }: { children: ReactNode }) {
  const [profile] = useState(() => {
    const { quality } = useSettings.getState()
    usePerf.setState({ weak: quality === 'low' })
    return GRAPHICS_PROFILES[quality === 'auto' ? DEFAULT_QUALITY : quality]
  })
  const [contextLost, setContextLost] = useState(false)

  return (
    <div className="absolute inset-0">
      <Canvas
        dpr={[1, profile.maxDpr]}
        shadows={profile.shadows}
        camera={{ position: [0, 12, 34], fov: 50, near: 0.1, far: 230 }}
        gl={{
          antialias: profile.antialias,
          alpha: false,
          stencil: false,
          powerPreference: 'high-performance',
        }}
        onCreated={({ gl }) => {
          // Phones can drop the GL context (app switch, memory pressure). three.js restores it
          // when the default is prevented; we just tell the player what is happening.
          gl.domElement.addEventListener('webglcontextlost', (event) => {
            event.preventDefault()
            setContextLost(true)
          })
          gl.domElement.addEventListener('webglcontextrestored', () => setContextLost(false))
        }}
      >
        {children}
        <FpsMeter />
        <AdaptiveResolution />
      </Canvas>

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/70 px-6 text-center text-white">
          Graphics were interrupted by the device. Restoring…
        </div>
      )}
    </div>
  )
}
