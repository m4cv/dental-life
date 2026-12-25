import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { PerspectiveCamera } from 'three'
import { tired } from '@/life/life'
import { useLifeStore } from '@/state/useLifeStore'
import { useCaseStore } from '@/state/useCaseStore'
import { dataOf, holdQuality, lookAt, stepOf, tooShort, type Phase } from './engine'
import { createMouth } from './mouth'
import type { Site } from './types'
import { play } from '@/audio/sound'
import { finger, remark, toolNoise, useWorkStore } from './work'

/** The parts of a case that show the mouth from close up; the rest is played at the chair. */
export const CLOSE_UP: readonly Phase[] = ['exam', 'diagnosis', 'question', 'pick', 'work']

/** Seconds off the mark with a cutting instrument before it counts as a slip, and before the next one can count. */
const SLIP_AFTER = 0.3
const SLIP_PAUSE = 1.4

/**
 * Draws the mouth instead of the world while it is mounted (a positive frame priority takes over the drawing), so a phone never
 * draws both. It also runs the work with the instrument: the finger moves it, the engine is told when the step is done.
 */
export function MouthView() {
  const caseId = useCaseStore((s) => s.now?.id)
  const phase = useCaseStore((s) => s.now?.phase)
  const show = !!caseId && !!phase && CLOSE_UP.includes(phase)
  // the panel covers the right half while they talk: she and the patient move to the middle of what is left
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const beside = phase === 'history' || phase === 'advice'
  useEffect(() => {
    if (!beside) return
    camera.setViewOffset(size.width, size.height, size.width * 0.24, 0, size.width, size.height)
    return () => camera.clearViewOffset()
  }, [beside, camera, size])
  return show ? <Mouth key={caseId} /> : null
}

function Mouth() {
  const gl = useThree((s) => s.gl)
  const world = useThree((s) => s.scene)
  const mouth = useMemo(() => {
    const now = useCaseStore.getState().now
    if (!now) return null
    const c = dataOf(now)
    return createMouth({ tooth: c.tooth, missing: c.missing ?? [], box: c.box ?? 'occlusal', look: lookAt(now), environment: world.environment })
  }, [world])
  useEffect(() => () => {
    toolNoise.id = null
    mouth?.dispose()
  }, [mouth])
  // for scripts/play-case.mjs: where the open rings are on the picture
  useEffect(() => {
    const w = window as unknown as { __mouth?: () => unknown }
    w.__mouth = () => {
      const now = useCaseStore.getState().now
      const h = now?.phase === 'work' ? stepOf(now)?.handling : undefined
      if (!h || !mouth) return null
      return { kind: h.kind, from: h.gauge?.from, to: h.gauge?.to, open: h.sites.filter((s) => (run.current.done.get(s) ?? 0) < 1 && run.current.over === 0).map((s) => ({ site: s, ...mouth.onPicture(s) })) }
    }
    return () => void delete w.__mouth
  }, [mouth])

  const run = useRef({ key: '', done: new Map<Site, number>(), gauge: 0, was: false, off: 0, pause: 0, slips: 0, last: [0, 0], still: 0, over: 0, t: 0, tick: 0, beep: 0 })

  useFrame((state, delta) => {
    const now = useCaseStore.getState().now
    if (!mouth || !now) return
    const dt = Math.min(delta, 0.1)
    const r = run.current
    r.t += dt
    const step = stepOf(now)
    const key = `${now.step}:${now.phase}`
    const working = now.phase === 'work' && !!step
    if (key !== r.key) {
      r.key = key
      r.done = new Map((working ? step.handling.sites : []).map((s) => [s, 0]))
      r.gauge = 0
      r.off = 0
      r.slips = 0
      r.over = 0
      mouth.setTool(working ? step.tool : null)
      mouth.lift()
      useWorkStore.setState({ gauge: 0, done: 0 })
    }
    const { width, height } = state.size
    mouth.aim(working ? step.handling.sites : [], working ? 0 : 0.23, width / height)

    // too little sleep shows in the hand
    const life = useLifeStore.getState()
    const shake = life.on && tired(life.needs) ? 0.022 : 0
    let share = 0
    let busy = false
    if (working && step && r.over === 0) {
      const h = step.handling
      const open = h.sites.filter((s) => (r.done.get(s) ?? 0) < 1)
      if (finger.down) {
        const { on, far } = mouth.touch(finger.x + shake * Math.sin(r.t * 9.7), finger.y + shake * Math.cos(r.t * 7.9), open)
        const moved = Math.hypot(finger.x - r.last[0], finger.y - r.last[1])
        r.still = moved > 0.002 ? 0 : r.still + dt
        r.last = [finger.x, finger.y]
        busy = !!on
        if (h.kind === 'rub') {
          // working in small strokes is quicker than leaning on one point
          if (on) r.done.set(on, Math.min(1, (r.done.get(on) ?? 0) + (dt / h.seconds) * (r.still > 0.25 ? 0.55 : 1.15)))
          r.pause = Math.max(0, r.pause - dt)
          r.off = h.sharp && far ? r.off + dt : 0
          if (r.off > SLIP_AFTER && r.pause === 0) {
            r.slips++
            r.off = 0
            r.pause = SLIP_PAUSE
            remark(false, 'Careful: keep the tip inside the ring')
          }
        } else if (h.gauge && (on || r.gauge > 0)) {
          r.gauge = Math.min(h.gauge.max, r.gauge + (h.gauge.max / h.seconds) * dt)
          busy = true
        }
        r.was = true
      } else {
        if (r.was) mouth.lift()
        r.was = false
      }
      if (h.kind === 'rub') {
        const all = h.sites.map((s) => r.done.get(s) ?? 0)
        share = all.reduce((a, b) => a + b, 0) / all.length
        if (share >= 1) {
          r.over = 0.001
          remark(true, r.slips ? 'Done' : 'Done, cleanly')
        }
      } else if (h.gauge) {
        share = Math.min(1, r.gauge / h.gauge.from)
        const letGo = !finger.down && r.gauge > 0
        if (letGo && tooShort(h, r.gauge)) {
          remark(false, `Only ${r.gauge.toFixed(1)} ${h.gauge.unit}: that is not enough. Hold again`)
          r.gauge = 0
        } else if (letGo || r.gauge >= h.gauge.max) {
          const q = holdQuality(h, r.gauge)
          remark(q === 1, `${r.gauge.toFixed(1)} ${h.gauge.unit}: ${q === 1 ? 'just right' : r.gauge > h.gauge.to ? 'too much' : 'a little short'}`)
          r.over = 0.001
        }
        for (const s of h.sites) r.done.set(s, share)
      }
      mouth.mark(h.sites.map((s) => ({ site: s, done: r.over ? 1 : h.kind === 'hold' ? Math.min(0.999, share) : (r.done.get(s) ?? 0) })))
      r.tick += dt
      if (r.tick > 0.08 || r.over) {
        r.tick = 0
        useWorkStore.setState({ gauge: r.gauge, done: share })
      }
      mouth.setLook(lookAt(now, r.over ? 1 : share))
    } else if (r.over > 0 && step) {
      // a moment to see the result before the next step
      share = 1
      r.over += dt
      mouth.mark([])
      if (r.over > 1.1) {
        const q = step.handling.kind === 'hold' ? holdQuality(step.handling, r.gauge) : 1
        const slips = r.slips
        r.over = 0
        finger.down = false
        useCaseStore.getState().worked(q, slips)
      }
    } else {
      mouth.mark([])
      mouth.setLook(lookAt(now))
    }
    mouth.working(busy)
    toolNoise.id = working && step ? step.tool : null
    toolNoise.on = busy
    if (busy && step?.tool === 'curing') {
      r.beep -= dt
      if (r.beep < 0) {
        r.beep = 0.67
        play('beep')
      }
    }
    mouth.update(dt, r.t)
    gl.render(mouth.scene, mouth.camera)
  }, 1)
  return null
}
