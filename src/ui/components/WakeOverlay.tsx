import { useEffect, useRef } from 'react'
import { live } from '@/actions/live'
import { attendableOn, dayById } from '@/academics/timetable'
import { formatClock } from '@/home/routine'
import { useAcademicStore } from '@/state/useAcademicStore'
import { useRoutineStore } from '@/state/useRoutineStore'
import { useWakeStore } from '@/state/useWakeStore'

/** How long the words stay when nobody taps. */
const TITLE_MS = 5000

/** Over her waking up: the dark with the time of the alarm, black bars as in a film, then the words. A tap moves on. */
export function WakeOverlay() {
  const phase = useWakeStore((s) => s.phase)
  const day = useAcademicStore((s) => s.day)
  const minutes = useRoutineStore((s) => s.routine.minutes)
  const dark = useRef<HTMLDivElement>(null)
  const count = attendableOn(day).length

  useEffect(() => {
    if (phase === 'title') {
      const t = window.setTimeout(() => useWakeStore.getState().end(), TITLE_MS)
      return () => window.clearTimeout(t)
    }
    // the dark follows the scene, not the wall clock: a slow phone sees all of it
    let frame = 0
    const step = () => {
      const p = live.id === 'wake' && live.ready ? live.p : 0
      if (dark.current) dark.current.style.opacity = String(Math.max(0, Math.min(1, 1 - (p - 0.13) / 0.11)))
      frame = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(frame)
  }, [phase])

  return (
    <div data-testid="waking" data-phase={phase} className="absolute inset-0 z-20 select-none text-white" onPointerDown={() => useWakeStore.getState().tap()}>
      <div className="absolute inset-x-0 top-0 h-[9%] bg-black" />
      <div className="absolute inset-x-0 bottom-0 h-[9%] bg-black" />
      {phase === 'sleep' && (
        <div ref={dark} className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-[#05070f]">
          <p className="text-sm tracking-[0.3em] opacity-70">{dayById(day).name.toUpperCase()}</p>
          <p className="wake-ring font-mono text-5xl font-bold">⏰ {formatClock(minutes)}</p>
        </div>
      )}
      {phase === 'title' && (
        <div className="absolute inset-0 flex flex-col items-center justify-end bg-gradient-to-t from-black/70 via-transparent to-transparent pb-[13vh] text-center">
          <p data-testid="wake-title" className="wake-title px-4 text-[clamp(1.6rem,5vw,2.75rem)] font-extrabold leading-tight drop-shadow-lg">Help Shahd through her day</p>
          <p className="wake-title mt-1 text-sm opacity-90" style={{ animationDelay: '0.45s' }}>{dayById(day).name} · {count === 0 ? 'no classes today' : count === 1 ? 'one class today' : `${count} classes today`}</p>
          <p className="wake-title mt-3 text-xs opacity-70" style={{ animationDelay: '1.1s' }}>Tap to start</p>
        </div>
      )}
    </div>
  )
}
