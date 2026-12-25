import { formatClock } from '@/home/routine'
import { nextSession } from '@/academics/attendance'
import { bearingDegrees } from '@/academics/guide'
import { along } from '@/map/walk'
import { useObjectiveStore } from '@/state/useObjectiveStore'
import { useAcademicStore } from '@/state/useAcademicStore'
import { usePlayerStore } from '@/state/usePlayerStore'
import { useRouteStore } from '@/state/useRouteStore'
import { useRoutineStore } from '@/state/useRoutineStore'
import { GuideCard, useUnwrapped } from './GuideCard'
import { arrowDegrees, instructionAt, projectOnRoute, remainingFrom } from '@/streets/routeLayout'

/**
 * The way to the university (Stage 7): an arrow that points along the route whichever way the camera looks,
 * the distance left along the road and what to do next. Only once the front door is open; after she arrives it
 * becomes a plain card saying so, and it goes away once she is inside the main building (Stage 8). Worked out from the 4 Hz position the rig publishes.
 */
export function RouteHud() {
  const doorOpen = useRoutineStore((s) => s.routine.doorOpen)
  const arrivedAt = useRouteStore((s) => s.arrivedAt)
  const entered = useRouteStore((s) => s.enteredAt !== null)
  const x = usePlayerStore((s) => s.x)
  const z = usePlayerStore((s) => s.z)
  const camDeg = usePlayerStore((s) => s.camDeg)
  const arrow = useUnwrapped(Math.round(arrowDegrees(x, z, (camDeg * Math.PI) / 180)))
  const day = useAcademicStore((s) => s.day)
  const record = useAcademicStore((s) => s.record)
  const now = useRoutineStore((s) => s.routine.minutes)
  // nothing left to attend: the way home is shown instead
  const task = useObjectiveStore((s) => s.now)
  const way = useObjectiveStore((s) => s.way)
  const toDoor = useUnwrapped(way ? Math.round(bearingDegrees(x, z, along(way.points, 2), (camDeg * Math.PI) / 180)) : 0)
  if (task?.kind === 'task') return null
  if (!doorOpen || entered || nextSession(day, now, record) === null) return null
  if (arrivedAt !== null && task?.kind !== 'drive') {
    return (
      <GuideCard
        testId="route-hud"
        data={{ phase: 'arrived' }}
        arrow={way ? toDoor : null}
        fill="#fcd34d"
        short={way ? `${Math.round(way.length)} m` : '✓ University'}
        title={`You arrived at the university · ${formatClock(arrivedAt)}`}
        lines={['Walk up the steps and in through the main entrance.']}
        news="arrived"
        tint="bg-emerald-900/60"
      />
    )
  }
  const left = Math.round(remainingFrom(x, z))
  const step = instructionAt(projectOnRoute(x, z).s)
  return (
    <GuideCard
      testId="route-hud"
      data={{ phase: 'navigating', remaining: left, arrow, step }}
      arrow={arrow}
      fill="#fcd34d"
      short={`${left} m`}
      title={`University · ${left} m`}
      lines={[step]}
      news={step}
    />
  )
}
