import { useEffect, useState } from 'react'
import { formatClock, stepsFor } from '@/home/routine'
import { dayById } from '@/academics/timetable'
import { useAcademicStore } from '@/state/useAcademicStore'
import { daylight } from '@/environment/daytime'
import { classesOver, todayTasks, useLifeStore } from '@/state/useLifeStore'
import { usePlayerStore } from '@/state/usePlayerStore'
import { usePromptStore } from '@/state/usePromptStore'
import { useRouteStore } from '@/state/useRouteStore'
import { useRoutineStore } from '@/state/useRoutineStore'
import { ZONE_NAMES } from '@/street/streetLayout'
import { worldZoneAt } from '@/streets/routeLayout'

/** Where she is, by name (home, yard, lane, Ninety Street, the roundabout, Al-Shaab Street, the university). Reads the 4 Hz position the rig publishes. */
function PlaceChip() {
  const zone = usePlayerStore((s) => worldZoneAt(s.x, s.z))
  return (
    <div data-testid="place" data-zone={zone} className="rounded-full bg-black/45 px-3 py-1 text-sm text-white backdrop-blur">
      {ZONE_NAMES[zone]}
    </div>
  )
}

/** Morning checklist, clock, a short message after each step and a progress bar while she acts. */
export function RoutineHud({ showPlace = false }: { showPlace?: boolean }) {
  const routine = useRoutineStore((s) => s.routine)
  const toast = useRoutineStore((s) => s.toast)
  const arrived = useRouteStore((s) => s.arrivedAt !== null)
  const day = useAcademicStore((s) => s.day)
  const entered = useRouteStore((s) => s.enteredAt !== null)
  const life = useLifeStore()
  // once she is inside the university (or the classes are over) the morning list makes room for the day's list
  const tasks = life.on && (entered || (routine.doorOpen && classesOver())) ? todayTasks(life) : null
  // on the road the list only keeps what is still to do, so it does not stand in front of the street
  const gone = (done: boolean) => (done && routine.doorOpen ? 'sr-only' : done ? 'text-emerald-300 line-through' : '')
  const night = daylight(routine.minutes).lamps > 0.5
  const busy = usePromptStore((s) => s.busy)
  const [shownToast, setShownToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) {
      setShownToast(null)
      return
    }
    setShownToast(toast.text)
    const t = window.setTimeout(() => setShownToast(null), 4200)
    return () => window.clearTimeout(t)
  }, [toast])

  return (
    <>
      <div className="hud-top-safe pointer-events-none absolute inset-x-0 top-0 flex justify-center gap-2">
        <div data-testid="clock" className="rounded-full bg-black/45 px-4 py-1 font-mono text-sm text-white backdrop-blur">
          {night ? '☾' : '☀'} <span data-testid="weekday">{dayById(day).short}</span> {formatClock(routine.minutes)}
        </div>
        {showPlace && <PlaceChip />}
      </div>

      <ul
        data-testid="routine-hud"
        className="pointer-events-none absolute left-0 rounded-xl bg-black/35 px-3 py-1.5 text-xs leading-5 text-white backdrop-blur"
        style={{ top: 'calc(max(env(safe-area-inset-top), 0.75rem) + 2.75rem)', marginLeft: 'max(env(safe-area-inset-left), 0.75rem)' }}
      >
        {tasks?.map((t) => (
          <li key={t.id} data-testid={`task-${t.id}`} data-done={t.done} className={gone(t.done)}>
            {t.done ? '✓' : '○'} {t.text}
          </li>
        ))}
        {!tasks && stepsFor(routine).map((s) => {
          const done = routine.done.includes(s.id)
          return (
            <li key={s.id} data-testid={`routine-step-${s.id}`} data-done={done} className={gone(done)}>
              {done ? '✓' : '○'} {s.label}
            </li>
          )
        })}
        {!tasks && (<>
        <li data-testid="routine-step-door" data-done={routine.doorOpen} className={routine.doorOpen ? 'sr-only' : 'text-amber-200'}>
          {routine.doorOpen ? '✓' : '○'} {routine.free ? 'Go out' : 'Leave for university'}
        </li>
        {!routine.free && <li data-testid="routine-step-arrive" data-done={arrived} className={arrived ? 'text-emerald-300 line-through' : routine.doorOpen ? 'text-amber-200' : ''}>
          {arrived ? '✓' : '○'} Reach the university
        </li>}
        </>)}
      </ul>

      {shownToast && (
        <p
          data-testid="toast"
          className="pointer-events-none absolute inset-x-0 mx-auto w-fit max-w-[70%] rounded-full bg-black/60 px-4 py-2 text-center text-sm text-white"
          style={{ top: 'calc(max(env(safe-area-inset-top), 0.75rem) + 4.6rem)' }}
        >
          {shownToast}
        </p>
      )}

      {busy && (
        <div
          data-testid="action-progress"
          data-progress={busy.progress}
          className="pointer-events-none absolute inset-x-0 mx-auto w-fit min-w-48 max-w-[60%] rounded-full bg-black/55 px-4 py-2 text-center text-xs text-white"
          style={{ bottom: 'calc(max(env(safe-area-inset-bottom), 1rem) + 0.75rem)' }}
        >
          {busy.label}…
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/25">
            <div className="h-full bg-amber-300" style={{ width: `${Math.round(busy.progress * 100)}%` }} />
          </div>
        </div>
      )}
    </>
  )
}
