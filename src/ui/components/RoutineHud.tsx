import { useEffect, useState } from 'react'
import { formatClock, stepsFor } from '@/home/routine'
import { bearingDegrees } from '@/academics/guide'
import { along } from '@/map/walk'
import { GuideCard, useUnwrapped } from './GuideCard'
import { dayById } from '@/academics/timetable'
import { useAcademicStore } from '@/state/useAcademicStore'
import { daylight } from '@/environment/daytime'
import { classesOver, todayTasks, useLifeStore } from '@/state/useLifeStore'
import { useObjectiveStore } from '@/state/useObjectiveStore'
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

/** What to do now (one thing at a time), the clock, a short message after each step and a progress bar while she acts. */
export function RoutineHud({ showPlace = false }: { showPlace?: boolean }) {
  const routine = useRoutineStore((s) => s.routine)
  const toast = useRoutineStore((s) => s.toast)
  const arrived = useRouteStore((s) => s.arrivedAt !== null)
  const day = useAcademicStore((s) => s.day)
  const entered = useRouteStore((s) => s.enteredAt !== null)
  const life = useLifeStore()
  // once she is inside the university (or the classes are over) the morning list makes room for the day's list
  const tasks = life.on && (entered || (routine.doorOpen && classesOver())) ? todayTasks(life) : null
  const now = useObjectiveStore((s) => s.now)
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

      <div
        data-testid="routine-hud"
        data-task={now?.id}
        className="pointer-events-none absolute left-0 max-w-[24%] rounded-2xl bg-black/45 py-1.5 pl-2 pr-3 text-white backdrop-blur"
        style={{ top: 'calc(max(env(safe-area-inset-top), 0.75rem) + 3rem)', marginLeft: 'max(env(safe-area-inset-left), 0.75rem)' }}
      >
        {now ? (
          <div key={now.id} className="task-in flex items-center gap-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pink-500/90 text-lg" aria-hidden>{now.icon}</span>
            <div className="min-w-0 leading-tight">
              {now.step && <p className="text-[10px] font-semibold uppercase tracking-wide text-pink-200">Step {now.step[0]} of {now.step[1]}</p>}
              <p data-testid="task-text" className="text-[13px] font-bold">{now.text}</p>
              <p className="text-[11px] opacity-80">{now.where}</p>
            </div>
          </div>
        ) : (
          <p className="text-xs">One moment…</p>
        )}
        {/* the whole list stays for screen readers (and in the phone, under Today) */}
        <ul className="sr-only">
          {tasks?.map((t) => <li key={t.id} data-testid={`task-${t.id}`} data-done={t.done}>{t.done ? '✓' : '○'} {t.text}</li>)}
          {!tasks && stepsFor(routine).map((s) => {
            const done = routine.done.includes(s.id)
            return <li key={s.id} data-testid={`routine-step-${s.id}`} data-done={done}>{done ? '✓' : '○'} {s.label}</li>
          })}
          {!tasks && <li data-testid="routine-step-door" data-done={routine.doorOpen}>{routine.doorOpen ? '✓' : '○'} {routine.free ? 'Go out' : 'Leave for university'}</li>}
          {!tasks && !routine.free && <li data-testid="routine-step-arrive" data-done={arrived}>{arrived ? '✓' : '○'} Reach the university</li>}
        </ul>
      </div>

      {shownToast && (
        <p
          data-testid="toast"
          className="pointer-events-none absolute inset-x-0 mx-auto w-fit max-w-[50%] rounded-2xl bg-black/60 px-4 py-2 text-center text-sm text-white"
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

/** The arrow and the metres to the thing she does now, when no other card guides her there. */
export function TaskHud() {
  const now = useObjectiveStore((s) => s.now)
  const way = useObjectiveStore((s) => s.way)
  const x = usePlayerStore((s) => s.x)
  const z = usePlayerStore((s) => s.z)
  const camDeg = usePlayerStore((s) => s.camDeg)
  const busy = usePromptStore((s) => s.busy !== null)
  const aim = way ? along(way.points, 1.6) : null
  const arrow = useUnwrapped(aim ? Math.round(bearingDegrees(x, z, aim, (camDeg * Math.PI) / 180)) : 0)
  if (!now || now.kind !== 'task' || !way || busy) return null
  const left = Math.round(way.length)
  return (
    <GuideCard
      testId="task-hud"
      data={{ task: now.id, remaining: left, arrow }}
      arrow={left < 1 ? null : arrow}
      fill="#f9a8d4"
      short={left < 1 ? 'Here' : `${left} m`}
      title={`${now.text} · ${left} m`}
      lines={[now.where]}
      news={now.id}
      quiet
    />
  )
}
