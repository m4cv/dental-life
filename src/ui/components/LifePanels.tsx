import { useEffect, useState, type ReactNode } from 'react'
import { SUBJECT_NAMES, dayById } from '@/academics/timetable'
import { formatClock } from '@/home/routine'
import { SEMESTER, SHOPS, money, resultsOf, resultsToday, type DayTask, type ShopId } from '@/life/life'
import { TALKERS, inbox, lineFor, type TalkId } from '@/life/people'
import { answered, choose, finished, next, rightOf } from '@/life/quiz'
import { useAcademicStore } from '@/state/useAcademicStore'
import { grades, todayTasks, useLifeStore } from '@/state/useLifeStore'
import { SettingsPanel } from './SettingsPanel'
import { MapView } from './MapView'
import { useCaseStore } from '@/state/useCaseStore'
import { useWakeStore } from '@/state/useWakeStore'
import { useRoutineStore } from '@/state/useRoutineStore'

const life = () => useLifeStore.getState()

export function Sheet({ title, sub, onClose, children, wide = false, testid }: { title: string; sub?: string; onClose?: () => void; children: ReactNode; wide?: boolean; testid: string }) {
  return (
    <div data-testid={testid} className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-3">
      <div className={'flex max-h-full w-full flex-col rounded-2xl bg-sky-50 p-3 text-slate-900 shadow-2xl ' + (wide ? 'max-w-2xl' : 'max-w-lg')}>
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="leading-tight">
            <p className="text-base font-extrabold">{title}</p>
            {sub && <p className="text-xs text-slate-600">{sub}</p>}
          </div>
          {onClose && <button type="button" data-testid={`${testid}-close`} className="btn-hud shrink-0 !bg-slate-800" onClick={onClose}>Close</button>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto" style={{ touchAction: 'pan-y' }}>{children}</div>
      </div>
    </div>
  )
}

function Shop({ shop }: { shop: ShopId }) {
  const s = SHOPS[shop]
  const purse = useLifeStore((q) => q.money)
  const bag = useLifeStore((q) => q.bag)
  const [last, setLast] = useState<string | null>(null)
  return (
    <Sheet testid="shop" title={s.name} sub={`${s.hello} · You have ${money(purse)}`} onClose={() => life().close()}>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {s.goods.map((g) => {
          const have = !!g.keep && bag.includes(g.id)
          return (
            <li key={g.id} className="flex items-center gap-2 rounded-xl bg-white p-2 shadow-sm">
              <div className="min-w-0 flex-1 leading-tight">
                <p className="text-sm font-bold">{g.name}</p>
                <p className="text-[11px] text-slate-600">{g.what}</p>
              </div>
              <button type="button" data-testid={`buy-${g.id}`} disabled={have || purse < g.price} onClick={() => { life().buy(shop, g.id); setLast(g.name) }}
                className="min-h-11 shrink-0 rounded-lg bg-blue-700 px-2.5 text-xs font-bold text-white disabled:bg-slate-300">
                {have ? 'In your bag' : money(g.price)}
              </button>
            </li>
          )
        })}
      </ul>
      {last && <p className="mt-2 text-xs font-semibold text-emerald-800">{last}: thank you!</p>}
    </Sheet>
  )
}

function Talk({ who }: { who: TalkId }) {
  const t = TALKERS[who]
  const day = useAcademicStore((q) => q.day)
  const week = useLifeStore((q) => q.week)
  const bag = useLifeStore((q) => q.bag)
  const line = lineFor(who, day, week)
  const [said, setSaid] = useState<number | null>(null)
  const a = said === null ? null : line.answers[said]
  return (
    <div data-testid="talk" className="pointer-events-auto absolute inset-0 z-30 flex items-end justify-center p-3">
      <div className="w-full max-w-xl rounded-2xl bg-sky-50/95 p-3 text-slate-900 shadow-2xl">
        <p className="text-sm font-extrabold">{t.name} <span className="font-normal text-slate-500">· {t.who}</span></p>
        <p className="mt-1 rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-sm shadow-sm">{a ? a.back : line.says}</p>
        {a ? (
          <button type="button" data-testid="talk-close" className="btn-primary mt-2 !min-h-11 w-full !text-base" onClick={() => life().close()}>See you later</button>
        ) : (
          <div className="mt-2 grid gap-1.5">
            {line.answers.map((x, i) => (!x.needs || bag.includes(x.needs) ? (
              <button key={x.text} type="button" data-testid={`say-${i}`} className="min-h-11 rounded-xl bg-blue-700 px-3 py-1.5 text-left text-[13px] font-semibold text-white"
                onClick={() => {
                  setSaid(i)
                  life().lift({ mood: x.mood })
                  life().mark('friend')
                  if (x.needs) useLifeStore.setState({ bag: bag.filter((b, k) => !(b === x.needs && k === bag.indexOf(b))) })
                  const r = useRoutineStore.getState()
                  r.advanceTo(r.routine.minutes + 4)
                }}>
                {x.text}
              </button>
            ) : null))}
          </div>
        )}
      </div>
    </div>
  )
}

function Quiz() {
  const q = useLifeStore((s) => s.quiz)
  if (!q) return null
  if (finished(q)) {
    const right = rightOf(q)
    return (
      <Sheet testid="quiz" title={q.title}>
        <p data-testid="quiz-score" className="py-3 text-center text-3xl font-extrabold">{right} of {q.items.length}</p>
        <p className="mb-3 text-center text-sm text-slate-700">{right === q.items.length ? 'Every one right. The lecturer nods.' : right * 2 >= q.items.length ? 'Good. The rest you can study tonight.' : 'This one needs another evening with the book.'}</p>
        <button type="button" data-testid="quiz-end" className="btn-primary !min-h-12 w-full !text-base" onClick={() => life().endQuiz()}>Done</button>
      </Sheet>
    )
  }
  const x = q.items[q.at]
  const done = answered(q)
  return (
    <Sheet testid="quiz" title={q.title} sub={`Question ${q.at + 1} of ${q.items.length} · ${SUBJECT_NAMES[x.subject]}`}>
      <p className="mb-2 text-sm font-semibold">{x.item.q}</p>
      <div className="grid gap-1.5">
        {x.options.map((o) => {
          const right = o === x.item.a[0]
          const mine = q.chosen[q.at] === o
          return (
            <button key={o} type="button" data-testid="quiz-option" data-right={right} disabled={done} onClick={() => life().playQuiz((s) => choose(s, o))}
              className={'min-h-11 rounded-xl px-3 py-1.5 text-left text-[13px] font-semibold ' + (done ? (right ? 'bg-emerald-600 text-white' : mine ? 'bg-rose-200 text-rose-900' : 'bg-slate-100 text-slate-400') : 'bg-white shadow-sm active:bg-sky-100')}>
              {o}
            </button>
          )
        })}
      </div>
      {done && (
        <>
          <p className="mt-2 rounded-xl bg-emerald-100 px-3 py-2 text-[13px]">{x.item.why}</p>
          <button type="button" data-testid="quiz-next" className="btn-primary mt-2 !min-h-11 w-full !text-base" onClick={() => life().playQuiz(next)}>Next</button>
        </>
      )}
    </Sheet>
  )
}

function Night({ from, to, tasks }: { from: string; to: string; tasks: DayTask[] }) {
  const [dark, setDark] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const a = window.setTimeout(() => setDark(true), 40)
    // the new day begins while the screen is dark
    const b = window.setTimeout(() => {
      life().morning()
      setReady(true)
    }, 1300)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [])
  const name = (d: string) => dayById(d as 'sat').name
  return (
    <div data-testid="night" className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#070b18] text-white transition-opacity duration-1000" style={{ opacity: dark ? 1 : 0 }}>
      <p className="text-sm opacity-70">{name(from)} is over</p>
      <ul className="text-sm">
        {tasks.map((t) => <li key={t.id} className={t.done ? 'text-emerald-300' : 'opacity-60'}>{t.done ? '✓' : '○'} {t.text}</li>)}
      </ul>
      <button type="button" data-testid="wake" disabled={!ready} className="btn-primary !min-h-12 min-w-56 !text-base disabled:opacity-40" onClick={() => {
        if (resultsToday(useAcademicStore.getState().day, life().week)) return life().open({ kind: 'certificate' })
        life().close()
        useWakeStore.getState().begin()
      }}>Good morning, {name(to)}</button>
    </div>
  )
}

/** The end of the semester: her results on one sheet. The game goes on afterwards. */
function Certificate() {
  const week = useLifeStore((s) => s.week)
  const patients = useCaseStore((s) => s.records)
  const r = resultsOf(grades())
  const line = (k: string, v: string) => <li className="flex justify-between gap-6 border-b border-amber-900/15 py-1"><span>{k}</span><b>{v}</b></li>
  const mean = patients.length ? Math.round(patients.reduce((a, b) => a + b.total, 0) / patients.length) : 0
  return (
    <div data-testid="certificate" className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-3">
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-lg border-8 border-double border-amber-700/60 bg-[#fdf8ea] px-6 py-4 text-center text-slate-900 shadow-2xl">
        <p className="text-xs uppercase tracking-[0.25em] text-amber-900">End of semester {(week - 1) / SEMESTER}</p>
        <p className="mt-1 text-2xl font-extrabold">{r.passed ? 'Passed' : 'Not yet'}</p>
        <p className="text-sm text-slate-700">{r.passed ? 'Mum cried, Dad called the whole family, and Noor is already planning the beach.' : 'The next semester starts today. Noor says: we do it together.'}</p>
        <ul className="mx-auto mt-2 max-w-sm text-left text-sm">
          {line('Average', r.average === null ? '–' : `${r.average} of 100`)}
          {line('Classes attended', `${r.attendance}%`)}
          {line('Patients treated', patients.length ? `${patients.length}, mean mark ${mean}` : 'none')}
          {line('Strongest subject', r.best ? SUBJECT_NAMES[r.best] : '–')}
        </ul>
        <button type="button" data-testid="certificate-close" className="btn-primary mt-3 !min-h-11 w-full !text-base" onClick={() => {
          life().close()
          useWakeStore.getState().begin()
        }}>Go on living</button>
      </div>
    </div>
  )
}

const TABS = ['Today', 'Map', 'Messages', 'Grades', 'Settings'] as const

function Phone() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Today')
  const s = useLifeStore()
  const day = useAcademicStore((q) => q.day)
  const minutes = useRoutineStore((q) => q.routine.minutes)
  const mail = inbox(day, s.week, minutes)
  return (
    <Sheet testid="phone" wide title={`${dayById(day).name} · week ${s.week} · ${formatClock(minutes)}`} sub={money(s.money)} onClose={() => s.close()}>
      <div className="mb-2 flex gap-1">
        {TABS.map((t) => (
          <button key={t} type="button" data-testid={`phone-${t.toLowerCase()}`} onClick={() => setTab(t)} className={'min-h-9 flex-1 rounded-full text-xs font-bold ' + (tab === t ? 'bg-blue-700 text-white' : 'bg-white')}>{t}</button>
        ))}
      </div>
      {tab === 'Today' && (
        <ul className="grid gap-1.5">
          {todayTasks(s).map((t) => <li key={t.id} className={'rounded-xl bg-white px-3 py-2 text-sm ' + (t.done ? 'text-emerald-800' : '')}>{t.done ? '✓' : '○'} {t.text}</li>)}
        </ul>
      )}
      {tab === 'Map' && <MapView />}
      {tab === 'Messages' && (
        <ul className="grid gap-1.5">
          {mail.length === 0 && <li className="rounded-xl bg-white px-3 py-2 text-sm text-slate-600">No messages yet today.</li>}
          {mail.map((m) => (
            <li key={m.id} className="rounded-xl bg-white px-3 py-2 text-sm">
              <p className="text-xs font-bold text-blue-800">{m.from} · {formatClock(m.at)}</p>
              {m.text}
            </li>
          ))}
        </ul>
      )}
      {tab === 'Grades' && <Grades />}
      {tab === 'Settings' && <SettingsPanel />}
    </Sheet>
  )
}

function Grades() {
  const lines = grades()
  return (
    <table data-testid="grades" className="w-full border-separate border-spacing-y-1 text-left text-xs">
      <thead><tr className="text-slate-600"><th className="pl-2">Subject</th><th>Attended</th><th>Quizzes</th><th>Clinic</th><th>Total</th></tr></thead>
      <tbody>
        {lines.map((l) => (
          <tr key={l.subject} className="bg-white">
            <td className="rounded-l-lg py-1.5 pl-2 font-semibold">{SUBJECT_NAMES[l.subject]}</td>
            <td>{l.attended + l.missed ? `${l.attended} of ${l.attended + l.missed}` : '–'}</td>
            <td>{l.quiz === null ? '–' : `${Math.round(l.quiz)}%`}</td>
            <td>{l.clinic === null ? '–' : Math.round(l.clinic)}</td>
            <td className="rounded-r-lg font-bold">{l.total === null ? '–' : l.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Whatever of daily life is open: a shop, a talk, a quiz, the phone, the night. */
export function LifePanels() {
  const panel = useLifeStore((s) => s.panel)
  if (!panel) return null
  switch (panel.kind) {
    case 'shop':
      return <Shop shop={panel.shop} />
    case 'talk':
      return <Talk key={panel.who} who={panel.who} />
    case 'quiz':
      return <Quiz />
    case 'night':
      return <Night {...panel} />
    case 'certificate':
      return <Certificate />
    case 'phone':
      return <Phone />
  }
}

export function PhoneButton() {
  const on = useLifeStore((s) => s.on)
  const day = useAcademicStore((q) => q.day)
  const week = useLifeStore((q) => q.week)
  const count = useRoutineStore((q) => inbox(day, week, q.routine.minutes).length)
  const [seen, setSeen] = useState('')
  const key = `${week}${day}${count}`
  if (!on) return null
  return (
    <button type="button" data-testid="btn-phone" className="btn-hud pointer-events-auto relative shrink-0 whitespace-nowrap" aria-label="Open your phone" onClick={() => { setSeen(key); life().open({ kind: 'phone' }) }}>
      📱
      {count > 0 && seen !== key && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500" />}
    </button>
  )
}

/** Food, energy and mood: three small bars. */
export function NeedsHud() {
  const on = useLifeStore((s) => s.on)
  const n = useLifeStore((s) => s.needs)
  if (!on) return null
  return (
    <div data-testid="needs" data-food={Math.round(n.food)} data-energy={Math.round(n.energy)} data-mood={Math.round(n.mood)} className="flex w-24 flex-col gap-1 rounded-xl bg-black/45 px-2 py-1.5 backdrop-blur">
      {([['🍞', n.food, 'Food'], ['⚡', n.energy, 'Energy'], ['☺', n.mood, 'Mood']] as const).map(([icon, v, label]) => (
        <div key={label} className="flex items-center gap-1.5 text-[11px] leading-none text-white" aria-label={`${label} ${Math.round(v)}`}>
          <span className="w-3.5 text-center">{icon}</span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25"><span className={'block h-full rounded-full ' + (v < 20 ? 'bg-rose-400' : v < 45 ? 'bg-amber-300' : 'bg-emerald-300')} style={{ width: `${v}%` }} /></span>
        </div>
      ))}
    </div>
  )
}
