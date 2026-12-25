import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { live } from '@/actions/live'
import { sample, scriptOf } from '@/actions/choreo'
import { toolNoise } from '@/clinic/work'
import { daylight } from '@/environment/daytime'
import { useCaseStore } from '@/state/useCaseStore'
import { useDriveStore } from '@/state/useDriveStore'
import { useLifeStore } from '@/state/useLifeStore'
import { usePlayerStore } from '@/state/usePlayerStore'
import { useRoutineStore } from '@/state/useRoutineStore'
import { insideHome } from '@/street/streetLayout'
import { insideBuilding } from '@/university/uniLayout'
import { loop, pauseSound, play, quiet } from './sound'

/** Sounds at a moment of an action: [when it passes this progress, what]. */
const CUES: Record<string, [number, Parameters<typeof play>[0]][]> = {
  wake: [[0.02, 'beep'], [0.035, 'beep'], [0.08, 'beep'], [0.095, 'beep'], [0.14, 'beep'], [0.155, 'beep'], [0.22, 'click'], [0.38, 'cloth'], [0.72, 'cloth']],
  bed: [[0.1, 'cloth'], [0.35, 'cloth'], [0.6, 'cloth']],
  dress: [[0.1, 'door'], [0.35, 'cloth'], [0.54, 'cloth'], [0.72, 'cloth'], [0.9, 'door']],
  mirror: [[0.2, 'cloth'], [0.42, 'cloth']],
  eat: [[0.22, 'bite'], [0.27, 'bite'], [0.38, 'bite'], [0.43, 'bite'], [0.54, 'bite'], [0.6, 'bite'], [0.76, 'sip'], [0.8, 'sip']],
  pack: [[0.16, 'paper'], [0.42, 'paper'], [0.55, 'cloth'], [0.76, 'cloth']],
  door: [[0.6, 'door']],
  mask: [[0.18, 'paper'], [0.5, 'cloth']],
  gloves: [[0.15, 'paper'], [0.38, 'cloth'], [0.72, 'cloth']],
  study: [[0.2, 'paper'], [0.5, 'paper'], [0.8, 'paper']],
}
CUES.dinner = CUES.eat

/** What she hears: the street or the room, her steps, the car, and what she is doing. `traffic` is how near the next car is (0..1). */
export function Soundscape({ traffic }: { traffic: { current: number } }) {
  const st = useRef({ walked: 0, x: 0, z: 0, id: '', p: 0, bird: 3 })
  useEffect(() => {
    const seen = () => pauseSound(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', seen)
    // a message, a coin, a task done
    const a = useRoutineStore.subscribe((s, was) => s.toast && s.toast !== was.toast && play('message', 0.6))
    const b = useLifeStore.subscribe((s, was) => {
      if (s.money < was.money) play('coin')
      if (s.panel?.kind === 'night' && was.panel?.kind !== 'night') play('night')
    })
    return () => {
      document.removeEventListener('visibilitychange', seen)
      a()
      b()
      quiet()
    }
  }, [])

  useFrame((_, delta) => {
    const s = st.current
    const dt = Math.min(delta, 0.1)
    const p = usePlayerStore.getState()
    const drive = useDriveStore.getState()
    const mouth = useCaseStore.getState().now !== null
    const home = insideHome(p.x, p.z)
    const inside = home || insideBuilding(p.x, p.z)
    const night = daylight(useRoutineStore.getState().routine.minutes).lamps
    loop('air', inside ? 0.015 : 0.09)
    loop('night', inside ? 0 : 0.012 * night)
    loop('room', inside ? (home ? 0.05 : 0.12) : 0)
    loop('traffic', (inside ? 0.05 : 0.3) * traffic.current)
    loop('engine', drive.driving ? 0.1 + 0.08 * Math.min(1, drive.kmh / 40) : 0, 38 + (drive.kmh % 22) * 2.4 + drive.kmh * 1.1)
    s.bird -= dt
    if (s.bird < 0) {
      s.bird = 3 + Math.random() * 7
      if (!inside && night < 0.2 && !drive.driving) play('bird')
    }
    // her steps, from the speed the rig publishes
    if (!drive.driving && p.speed > 0.3 && live.id === null) {
      s.walked += p.speed * dt
      if (s.walked > (p.speed > 2.2 ? 1.15 : 0.7)) {
        s.walked = 0
        play(inside ? 'stepIn' : 'step', p.speed > 2.2 ? 1.2 : 0.8)
      }
    }
    // what she does
    const script = live.id ? scriptOf(live.id) : undefined
    const water = !!script?.water && sample(script.water, live.p) > 0.5
    loop('water', water ? 0.12 : 0)
    loop('brush', live.id === 'brush' && live.p > 0.26 && live.p < 0.66 ? 0.09 : 0)
    if (live.id !== s.id) {
      s.id = live.id ?? ''
      s.p = 0
    }
    if (live.id) {
      for (const [at, what] of CUES[live.id] ?? []) if (s.p < at && live.p >= at) play(what)
      s.p = live.p
    }
    // the instruments
    const tool = mouth ? toolNoise.id : null
    const on = toolNoise.on
    loop('drill', (tool === 'highSpeed' || tool === 'crownBur') && on ? 0.06 : 0, on ? 1 : 0.8)
    loop('slow', (tool === 'slowSpeed' || tool === 'polisher' || tool === 'prophy') && on ? 0.05 : 0)
    loop('scaler', tool === 'scaler' && on ? 0.035 : 0)
    loop('suction', mouth && tool ? 0.03 : 0)
  })
  return null
}
