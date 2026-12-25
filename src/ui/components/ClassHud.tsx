import { useEffect, useState } from 'react'
import { lectureState, nextSession, sessionCounts, type LectureState } from '@/academics/attendance'
import { PREP_STEPS, isClinicSession, nextPrepStep } from '@/academics/clinic'
import { guideHome } from '@/streets/homeRoute'
import { bearingDegrees, guideOut, guideToClinic, guideToSeat, type ClinicTarget } from '@/academics/guide'
import {
  DAYS,
  PLACE_NAMES,
  PLACE_ROOM,
  PLAYER_GROUP,
  attendableOn,
  dayById,
  formatTime,
  isAttendable,
  sessionDoctors,
  sessionTimes,
  sessionTitle,
  sessionsFor,
  type DayId,
  type Session,
} from '@/academics/timetable'
import { formatClock } from '@/home/routine'
import { useAcademicStore } from '@/state/useAcademicStore'
import { useClinicStore } from '@/state/useClinicStore'
import { usePlayerStore } from '@/state/usePlayerStore'
import { wayTo } from '@/map/places'
import { useMapStore } from '@/state/useMapStore'
import { placeOf } from './MapView'
import { useRouteStore } from '@/state/useRouteStore'
import { useRoutineStore } from '@/state/useRoutineStore'
import { worldZoneAt } from '@/streets/routeLayout'
import { useUnwrapped } from './RouteHud'

export const CAMPUS_ZONES = new Set(['university', 'lobby', 'corridor', 'hall1', 'hall2', 'office', 'courtyard', 'clinic'])

const STATE_LABEL: Record<LectureState, string> = {
  upcoming: 'Not started',
  open: 'In progress: you can still go in',
  closed: 'The door is shut',
  present: 'Present',
  late: 'Late',
  absent: 'Missed',
}
const STATE_STYLE: Record<LectureState, string> = {
  upcoming: 'bg-slate-200 text-slate-800',
  open: 'bg-amber-200 text-amber-900',
  closed: 'bg-orange-200 text-orange-900',
  present: 'bg-emerald-200 text-emerald-900',
  late: 'bg-yellow-200 text-yellow-900',
  absent: 'bg-rose-200 text-rose-900',
}
const KIND_LABEL = { lecture: 'Lecture', clinic: 'Clinic session', lab: 'Lab session' } as const

/** The button next to Menu that opens the timetable. */
export function TimetableButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" data-testid="btn-timetable" className="btn-hud pointer-events-auto shrink-0 whitespace-nowrap" aria-label="Open the timetable" onClick={() => setOpen(true)}>
        🗓
      </button>
      {open && <TimetablePanel onClose={() => setOpen(false)} />}
    </>
  )
}

function SessionRow({ s, today, now }: { s: Session; today: boolean; now: number }) {
  const record = useAcademicStore((a) => a.record)
  const state = today && isAttendable(s) ? lectureState(s, now, record) : null
  return (
    <li data-testid={`session-${s.id}`} data-state={state ?? s.kind} className="flex items-start gap-3 rounded-xl bg-white/80 px-3 py-2 text-slate-900">
      <div className="w-24 shrink-0 font-mono text-sm font-bold">{sessionTimes(s)}</div>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-sm font-bold">{sessionTitle(s)}</p>
        <p className="text-xs text-slate-700">
          {KIND_LABEL[s.kind]} · {PLACE_NAMES[s.place]}
        </p>
        <p className="text-xs text-slate-600">{sessionDoctors(s)}</p>
      </div>
      <div className="shrink-0 text-right">
        {state ? (
          <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${STATE_STYLE[state]}`}>{STATE_LABEL[state]}</span>
        ) : (
          <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">{isAttendable(s) ? 'Another day' : 'Not in the game'}</span>
        )}
      </div>
    </li>
  )
}

/** The week's timetable for her group: pick a day, see its sessions; today's lectures show how they went. */
function TimetablePanel({ onClose }: { onClose: () => void }) {
  const today = useAcademicStore((s) => s.day)
  const record = useAcademicStore((s) => s.record)
  const now = useRoutineStore((s) => s.routine.minutes)
  const [shown, setShown] = useState<DayId>(today)
  const sessions = sessionsFor(shown)
  const c = sessionCounts(today, now, record)
  return (
    <div data-testid="timetable-panel" className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/55 px-3 py-3" onClick={onClose}>
      <div className="flex max-h-full w-full max-w-2xl flex-col rounded-2xl bg-sky-50/95 p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="leading-tight text-slate-900">
            <p className="text-base font-extrabold">Timetable · Level 4 · Group {PLAYER_GROUP}</p>
            <p data-testid="attendance-summary" className="text-xs text-slate-700">
              Today ({dayById(today).name}): {c.sessions === c.lectures ? `${c.lectures} lectures` : `${c.sessions} sessions`} · {c.present} present · {c.late} late · {c.absent} missed · {c.pending} to come
            </p>
          </div>
          <button type="button" data-testid="btn-timetable-close" className="btn-hud shrink-0 !bg-slate-800 !text-white" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="mb-2 flex flex-wrap gap-1">
          {DAYS.map((d) => (
            <button
              key={d.id}
              type="button"
              data-testid={`tab-${d.id}`}
              data-active={shown === d.id}
              onClick={() => setShown(d.id)}
              className={'rounded-full px-3 py-1 text-xs font-bold ' + (shown === d.id ? 'bg-blue-700 text-white' : 'bg-white/80 text-slate-800')}
            >
              {d.short}
              {d.id === today ? ' · today' : ''}
            </button>
          ))}
        </div>
        <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
          {sessions.length === 0 && <li className="rounded-xl bg-white/80 px-3 py-2 text-sm text-slate-700">Nothing for Group {PLAYER_GROUP} on this day.</li>}
          {sessions.map((s) => (
            <SessionRow key={s.id} s={s} today={shown === today} now={now} />
          ))}
        </ul>
        <p className="mt-2 text-[11px] leading-tight text-slate-600">
          To attend a lecture, go to its hall and sit at your seat: the end chair of the first row, by the aisle. For a clinic session, go in by the double door at the west end of the ground-floor corridor, wash your hands, put on a mask and gloves, then sit at your dental unit. The lab sessions are listed as on the paper timetable; they are not part of the game.
        </p>
      </div>
    </div>
  )
}

/** What she still has to do before a clinic session: three chips that tick off as she goes. */
function PrepChips() {
  const prep = useClinicStore((s) => s.prep)
  return (
    <div data-testid="prep-chips" className="mt-0.5 flex gap-1">
      {PREP_STEPS.map((step) => {
        const done = prep.includes(step.id)
        return (
          <span
            key={step.id}
            data-testid={`prep-${step.id}`}
            data-done={done}
            className={'rounded-full px-1.5 py-px text-[10px] font-bold ' + (done ? 'bg-emerald-300 text-emerald-950' : 'bg-white/25 text-white')}
          >
            {done ? '✓ ' : ''}
            {step.id === 'wash' ? 'Wash' : step.id === 'mask' ? 'Mask' : 'Gloves'}
          </span>
        )
      })}
    </div>
  )
}

/** The next session (a lecture or a clinic session) and the way to its seat, once she is inside the university grounds. */
export function ClassHud() {
  const entered = useRouteStore((s) => s.enteredAt !== null)
  const x = usePlayerStore((s) => s.x)
  const z = usePlayerStore((s) => s.z)
  const camDeg = usePlayerStore((s) => s.camDeg)
  const day = useAcademicStore((s) => s.day)
  const record = useAcademicStore((s) => s.record)
  const pending = useAcademicStore((s) => s.pending)
  const prep = useClinicStore((s) => s.prep)
  const now = useRoutineStore((s) => s.routine.minutes)
  const next = nextSession(day, now, record)
  const clinic = next ? isClinicSession(next) : false
  const room = next && !clinic ? PLACE_ROOM[next.place] : undefined
  // in the clinic she gets ready first (the sink, the masks, the gloves), then goes to her stool
  const step = nextPrepStep(prep)
  const target: ClinicTarget = step ? step.id : 'seat'
  const guide = next ? (clinic ? guideToClinic(x, z, target) : room ? guideToSeat(x, z, room) : null) : null
  const arrow = useUnwrapped(guide ? Math.round(bearingDegrees(x, z, guide.aim, (camDeg * Math.PI) / 180)) : 0)
  const zone = worldZoneAt(x, z)
  if (!entered || pending || !CAMPUS_ZONES.has(zone) || !next) return null
  // below the toast (which shows for a few seconds at the top), like the route card
  const style = { top: 'calc(max(env(safe-area-inset-top), 0.75rem) + 4.75rem)' }
  if (!guide) return null
  const here = clinic ? zone === 'clinic' : zone === room
  const phase = !here ? 'walk' : clinic && step ? 'prep' : 'seat'
  const wait = next.start - now
  const when = wait > 0 ? `starts ${formatTime(next.start)} (in ${Math.round(wait)} min)` : `started ${formatTime(next.start)} · now ${formatClock(now)}`
  return (
    <div
      data-testid="class-hud"
      data-phase={phase}
      data-session={next.id}
      data-remaining={Math.round(guide.remaining)}
      data-arrow={arrow}
      className="pointer-events-none absolute inset-x-0 mx-auto flex w-fit max-w-[44%] items-center gap-3 rounded-2xl bg-black/50 px-3 py-1.5 text-white backdrop-blur"
      style={style}
    >
      <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" style={{ transform: `rotate(${arrow}deg)`, transition: 'transform 0.25s linear' }} aria-hidden>
        <circle cx="20" cy="20" r="19" fill="rgba(255,255,255,0.14)" />
        <path d="M20 5 L30 27 L20 22 L10 27 Z" fill="#7dd3fc" stroke="#1f2937" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-bold">
          {sessionTitle(next)} · {PLACE_NAMES[next.place]}
        </p>
        <p className="text-[11px] opacity-90">
          {when} · {Math.round(guide.remaining)} m
        </p>
        <p className="text-[11px] opacity-80">{guide.text}</p>
        {clinic && <PrepChips />}
      </div>
    </div>
  )
}

/** The way to a place chosen on the map (Stage 13). It goes away when she arrives. */
export function GoalHud() {
  const goal = useMapStore((s) => s.goal)
  const x = usePlayerStore((s) => s.x)
  const z = usePlayerStore((s) => s.z)
  const camDeg = usePlayerStore((s) => s.camDeg)
  const place = goal ? placeOf(goal) : null
  const out = guideOut(x, z)
  const way = place ? wayTo(x, z, place) : null
  // inside the building the way out comes first (unless the university is the goal: then she is there)
  const guide = place && way ? (out && goal !== 'university' ? { aim: out.aim, remaining: out.remaining + way.remaining, text: out.text } : { ...way, text: 'Follow the arrow' }) : null
  const arrow = useUnwrapped(guide ? Math.round(bearingDegrees(x, z, guide.aim, (camDeg * Math.PI) / 180)) : 0)
  const arrived = !!place && (Math.hypot(place.x - x, place.z - z) < 7 || (goal === 'university' && CAMPUS_ZONES.has(worldZoneAt(x, z))))
  useEffect(() => {
    if (!arrived || !place) return
    useMapStore.getState().set(null)
    useRoutineStore.getState().say(`You have reached: ${place.name}`)
  }, [arrived, place])
  if (!place || !guide || arrived) return null
  return (
    <div data-testid="goal-hud" data-remaining={Math.round(guide.remaining)} className="pointer-events-none absolute inset-x-0 mx-auto flex w-fit max-w-[44%] items-center gap-3 rounded-2xl bg-blue-900/70 px-3 py-1.5 text-white backdrop-blur" style={{ top: 'calc(max(env(safe-area-inset-top), 0.75rem) + 4.75rem)' }}>
      <Arrow deg={arrow} fill="#93c5fd" />
      <div className="min-w-0 leading-tight">
        <p className="text-sm font-bold">{place.icon} {place.name} · {Math.round(guide.remaining)} m</p>
        <p className="text-[11px] opacity-90">{guide.text}</p>
      </div>
    </div>
  )
}

/** When the classes are over (or on a Friday): the way home, out of the building and along the streets (Stage 12). */
export function HomeHud() {
  const x = usePlayerStore((s) => s.x)
  const z = usePlayerStore((s) => s.z)
  const camDeg = usePlayerStore((s) => s.camDeg)
  const doorOpen = useRoutineStore((s) => s.routine.doorOpen)
  const now = useRoutineStore((s) => s.routine.minutes)
  const day = useAcademicStore((s) => s.day)
  const record = useAcademicStore((s) => s.record)
  const pending = useAcademicStore((s) => s.pending)
  const entered = useRouteStore((s) => s.enteredAt !== null)
  const over = nextSession(day, now, record) === null
  const zone = worldZoneAt(x, z)
  const home = zone === 'home' || zone === 'yard'
  const guide = guideOut(x, z) ?? guideHome(x, z)
  const arrow = useUnwrapped(Math.round(bearingDegrees(x, z, guide.aim, (camDeg * Math.PI) / 180)))
  if (!doorOpen || pending || !over || home) return null
  const labs = sessionsFor(day).filter((s) => !isAttendable(s)).length
  const classes = attendableOn(day).some((s) => s.kind !== 'lecture')
  const inside = entered && CAMPUS_ZONES.has(zone)
  return (
    <div
      data-testid={inside ? 'class-hud' : 'home-hud'}
      data-phase="none"
      data-remaining={Math.round(guide.remaining)}
      className="pointer-events-none absolute inset-x-0 mx-auto flex w-fit max-w-[44%] items-center gap-3 rounded-2xl bg-black/50 px-3 py-1.5 text-white backdrop-blur"
      style={{ top: 'calc(max(env(safe-area-inset-top), 0.75rem) + 4.75rem)' }}
    >
      <Arrow deg={arrow} fill="#86efac" />
      <div className="min-w-0 leading-tight">
        <p className="text-sm font-bold">{inside ? (classes ? 'No more classes today' : 'No more lectures today') : `Home · ${Math.round(guide.remaining)} m`}</p>
        <p className="text-[11px] opacity-90">{guide.text}</p>
        {inside && labs > 0 && <p className="text-[11px] opacity-70">The lab session on your timetable is not part of the game.</p>}
      </div>
    </div>
  )
}

function Arrow({ deg, fill }: { deg: number; fill: string }) {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" style={{ transform: `rotate(${deg}deg)`, transition: 'transform 0.25s linear' }} aria-hidden>
      <circle cx="20" cy="20" r="19" fill="rgba(255,255,255,0.14)" />
      <path d="M20 5 L30 27 L20 22 L10 27 Z" fill={fill} stroke="#1f2937" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}
