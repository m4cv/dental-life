import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { answer, ask, begin, dataOf, diagnose, goOn, mayGoOn, pick, questionOf, report, shuffled, stepOf, test, type CaseState } from '@/clinic/engine'
import { CLOSE_UP } from '@/clinic/MouthView'
import { TOOLS } from '@/clinic/tools'
import { finger, useWorkStore } from '@/clinic/work'
import { useCaseStore } from '@/state/useCaseStore'
import { ToolIcon } from './ToolIcon'
import { Xray } from './Xray'

const play = (move: (s: CaseState) => CaseState) => useCaseStore.getState().play(move)
const PARTS: { label: string; phases: string[] }[] = [
  { label: 'History', phases: ['history'] },
  { label: 'Exam', phases: ['exam'] },
  { label: 'Diagnosis', phases: ['diagnosis'] },
  { label: 'Treatment', phases: ['question', 'pick', 'work'] },
  { label: 'Advice', phases: ['advice'] },
]

function Options({ options, seed, wrong, onPick, done }: { options: readonly string[]; seed: string; wrong: string[]; onPick: (o: string) => void; done: boolean }) {
  const list = useMemo(() => shuffled(options, seed), [options, seed])
  return (
    <div className="grid gap-1.5">
      {list.map((o) => {
        const right = done && o === options[0]
        const bad = wrong.includes(o)
        return (
          <button key={o} type="button" data-testid="case-option" data-right={o === options[0]} disabled={done || bad} onClick={() => onPick(o)}
            className={'min-h-11 rounded-xl px-3 py-1.5 text-left text-[13px] font-semibold leading-tight transition ' + (right ? 'bg-emerald-600 text-white' : bad ? 'bg-rose-100 text-rose-900/60 line-through' : done ? 'bg-slate-100 text-slate-400' : 'bg-white text-slate-900 shadow-sm active:bg-sky-100')}>
            {o}
          </button>
        )
      })}
    </div>
  )
}

function Note({ s }: { s: CaseState }) {
  if (!s.note) return null
  return (
    <p data-testid="case-note" className={'mt-2 rounded-xl px-3 py-2 text-[13px] leading-snug ' + (s.note.good ? 'bg-emerald-100 text-emerald-950' : 'bg-amber-100 text-amber-950')}>{s.note.text}</p>
  )
}

function Next({ s, label = 'Continue' }: { s: CaseState; label?: string }) {
  if (!mayGoOn(s)) return null
  return <button type="button" data-testid="case-next" className="btn-primary mt-2 !min-h-12 w-full !text-base" onClick={() => play(goOn)}>{label}</button>
}

/** The picture is the working area: the finger moves the instrument. */
function Finger() {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    finger.x = ((e.clientX - r.left) / r.width) * 2 - 1
    // the tip works a little above the fingertip on a touch screen, so the finger does not hide it
    const lift = e.pointerType === 'touch' ? 34 : 0
    finger.y = -(((e.clientY - lift - r.top) / r.height) * 2 - 1)
  }
  const up = () => (finger.down = false)
  useEffect(() => {
    return () => {
      finger.down = false
    }
  }, [])
  return (
    <div data-testid="case-work" className="pointer-events-auto absolute inset-0" style={{ touchAction: 'none' }}
      onPointerDown={(e) => { move(e); finger.down = true; e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={(e) => finger.down && move(e)} onPointerUp={up} onPointerCancel={up} />
  )
}

function WorkBar({ s }: { s: CaseState }) {
  const step = stepOf(s)
  const { gauge, done, said } = useWorkStore()
  const [shown, setShown] = useState(said)
  const first = useRef(said?.id)
  useEffect(() => {
    if (!said || said.id === first.current) return
    setShown(said)
    const t = window.setTimeout(() => setShown(null), 2200)
    return () => window.clearTimeout(t)
  }, [said])
  if (!step) return null
  const h = step.handling
  const g = h.gauge
  const inside = g && gauge >= g.from && gauge <= g.to
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 mx-auto w-[min(30rem,72%)] rounded-2xl bg-black/65 px-4 py-2 text-center text-white" style={{ bottom: 'max(env(safe-area-inset-bottom), 0.75rem)' }}>
        <p className="text-sm font-bold">{TOOLS[step.tool].name}</p>
        <p data-testid="case-how" className="text-xs opacity-90">{h.how}</p>
        {g ? (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-white/20">
              <div className="absolute inset-y-0 bg-emerald-400/50" style={{ left: `${(g.from / g.max) * 100}%`, width: `${((g.to - g.from) / g.max) * 100}%` }} />
              <div className={'absolute inset-y-0 left-0 rounded-full ' + (inside ? 'bg-emerald-300' : gauge > g.to ? 'bg-rose-400' : 'bg-sky-300')} style={{ width: `${(gauge / g.max) * 100}%` }} />
            </div>
            <span data-testid="case-gauge" className="w-16 text-right font-mono text-xs">{gauge.toFixed(1)} {g.unit}</span>
          </div>
        ) : (
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-emerald-300" style={{ width: `${done * 100}%` }} /></div>
        )}
      </div>
      {shown && (
        <p className={'pointer-events-none absolute inset-x-0 mx-auto w-fit rounded-full px-4 py-1.5 text-sm font-semibold ' + (shown.good ? 'bg-emerald-600 text-white' : 'bg-rose-700 text-white')} style={{ top: '4.5rem' }}>{shown.text}</p>
      )}
    </>
  )
}

function History({ s }: { s: CaseState }) {
  const c = dataOf(s)
  const last = c.history.find((h) => h.id === s.asked[s.asked.length - 1])
  return (
    <>
      <div className="mb-2 rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-[13px] leading-snug text-slate-900 shadow-sm" data-testid="patient-says">
        {last && <p className="mb-0.5 text-xs text-slate-500">You: {last.ask}</p>}
        {last ? last.answer : c.complaint}
      </div>
      <p className="mb-1.5 text-xs text-slate-600">Ask what matters for the diagnosis and for her or his safety.</p>
      <div className="grid gap-1.5">
        {c.history.map((h) => (
          <button key={h.id} type="button" data-testid={`ask-${h.id}`} onClick={() => play((x) => ask(x, h.id))}
            className={'min-h-11 rounded-xl px-3 py-1.5 text-left text-[13px] font-semibold leading-tight ' + (s.asked.includes(h.id) ? 'bg-emerald-100 text-emerald-950' : 'bg-white text-slate-900 shadow-sm active:bg-sky-100')}>
            {s.asked.includes(h.id) ? '✓ ' : ''}{h.ask}
          </button>
        ))}
      </div>
    </>
  )
}

function Exam({ s }: { s: CaseState }) {
  const c = dataOf(s)
  const last = c.exam.find((h) => h.id === s.tested[s.tested.length - 1])
  return (
    <>
      <div className="mb-2 grid grid-cols-2 gap-1.5">
        {c.exam.map((h) => (
          <button key={h.id} type="button" data-testid={`test-${h.id}`} onClick={() => play((x) => test(x, h.id))}
            className={'min-h-11 rounded-xl px-2 py-1.5 text-left text-[13px] font-semibold leading-tight ' + (s.tested.includes(h.id) ? 'bg-emerald-100 text-emerald-950' : 'bg-white text-slate-900 shadow-sm active:bg-sky-100')}>
            {s.tested.includes(h.id) ? '✓ ' : ''}{h.test}
          </button>
        ))}
      </div>
      {last?.xray && <div className="mx-auto max-w-56"><Xray look={c.xray} upper={c.tooth < 30} /></div>}
      {last ? <p data-testid="finding" className="mt-1.5 rounded-xl bg-white px-3 py-2 text-[13px] leading-snug text-slate-900 shadow-sm">{last.finding}</p> : <p className="text-xs text-slate-600">Choose a test. Each finding is written in the record.</p>}
    </>
  )
}

function Findings({ s }: { s: CaseState }) {
  const c = dataOf(s)
  return (
    <details className="mb-2 rounded-xl bg-white/70 px-3 py-1.5 text-xs text-slate-800">
      <summary className="min-h-6 cursor-pointer font-semibold">What you found</summary>
      <ul className="mt-1 list-disc space-y-1 pl-4">
        {c.history.filter((h) => s.asked.includes(h.id)).map((h) => <li key={h.id}>{h.answer}</li>)}
        {c.exam.filter((h) => s.tested.includes(h.id)).map((h) => <li key={h.id}>{h.finding}</li>)}
      </ul>
    </details>
  )
}

function Tools({ s }: { s: CaseState }) {
  const step = stepOf(s)
  const wrong = useWrong(`${s.step}`)
  const list = useMemo(() => (step ? shuffled([step.tool, ...step.others], `${s.id}${s.step}`) : []), [step, s.id, s.step])
  if (!step) return null
  const done = !!s.note?.good
  return (
    <>
      <p className="mb-1.5 text-xs text-slate-600">Take what you need from the tray.</p>
      <div className="grid grid-cols-2 gap-1.5">
        {list.map((t) => {
          const right = done && t === step.tool
          const bad = wrong.list.includes(t)
          return (
            <button key={t} type="button" data-testid={`tool-${t}`} data-right={t === step.tool} disabled={done || bad}
              onClick={() => { if (t !== step.tool) wrong.add(t); play((x) => pick(x, t)) }}
              className={'flex min-h-14 items-center gap-2 rounded-xl px-2 py-1 text-left text-xs font-semibold leading-tight ' + (right ? 'bg-emerald-600 text-white' : bad ? 'bg-rose-100 text-rose-900/60' : done ? 'bg-slate-100 text-slate-400' : 'bg-white text-slate-900 shadow-sm active:bg-sky-100')}>
              <ToolIcon id={t} className="h-10 w-10 shrink-0 rounded-lg bg-slate-700" />
              {TOOLS[t].name}
            </button>
          )
        })}
      </div>
    </>
  )
}

/** The wrong choices made on this card, so they can be struck out; forgotten with the next card. */
function useWrong(key: string) {
  const [state, set] = useState<{ key: string; list: string[] }>({ key, list: [] })
  const list = state.key === key ? state.list : []
  return { list, add: (o: string) => set({ key, list: [...list, o] }) }
}

function Report({ s }: { s: CaseState }) {
  const r = report(s)
  const c = dataOf(s)
  return (
    <Card title="The doctor's assessment" sub={`${c.patient.name} · ${c.title}`} wide>
      <div className="flex items-center gap-4">
        <div className={'flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full text-white ' + (r.total >= 80 ? 'bg-emerald-600' : r.total >= 50 ? 'bg-amber-600' : 'bg-rose-700')}>
          <span data-testid="case-total" className="text-2xl font-extrabold leading-none">{r.total}</span>
          <span className="text-[10px]">of 100</span>
        </div>
        <div className="min-w-0 flex-1">
          <p data-testid="case-grade" className="text-lg font-extrabold text-slate-900">{r.grade}</p>
          <ul className="mt-1 grid gap-1">
            {r.parts.map((p) => (
              <li key={p.label} className="grid grid-cols-[5.5rem_3rem_1fr] items-baseline gap-2 text-xs text-slate-800">
                <span className="font-semibold">{p.label}</span>
                <span className="font-mono">{p.points}/{p.of}</span>
                <span className="text-slate-600">{p.tip}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <button type="button" data-testid="case-close" className="btn-primary mt-3 !min-h-12 w-full !text-base" onClick={() => useCaseStore.getState().close()}>Finish the session</button>
    </Card>
  )
}

function Card({ title, sub, children, wide = false }: { title: string; sub?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/45 p-3">
      <div className={'max-h-full w-full overflow-y-auto rounded-2xl bg-sky-50 p-4 shadow-2xl ' + (wide ? 'max-w-xl' : 'max-w-md')}>
        <p className="text-lg font-extrabold leading-tight text-slate-900">{title}</p>
        {sub && <p className="mb-2 text-xs text-slate-600">{sub}</p>}
        {children}
      </div>
    </div>
  )
}

/** The whole case, from "good morning" to the doctor's mark (Stage 11). */
export function CasePanel() {
  const s = useCaseStore((q) => q.now)
  const wrong = useWrong(s ? `${s.phase}${s.step}` : '')
  if (!s) return null
  const c = dataOf(s)
  const step = stepOf(s)
  if (s.phase === 'intro')
    return (
      <Card title={c.title} sub={`Your patient: ${c.patient.name}, ${c.patient.age}`}>
        <p className="rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-sm leading-snug text-slate-900 shadow-sm">“{c.complaint}”</p>
        <p className="mt-2 text-xs text-slate-600">Ask, examine, decide, treat. The doctor marks your work at the end.</p>
        <div className="mt-3 flex gap-2">
          <button type="button" data-testid="case-begin" className="btn-primary !min-h-12 flex-1 !text-base" onClick={() => play(begin)}>Treat the patient</button>
          <button type="button" data-testid="case-watch" className="btn-hud !bg-slate-700" onClick={() => useCaseStore.getState().watch()}>Only watch today</button>
        </div>
      </Card>
    )
  if (s.phase === 'report') return <Report s={s} />
  if (s.phase === 'work')
    return (
      <div data-testid="case-panel" data-phase="work" className="absolute inset-0">
        <Finger />
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl bg-black/60 px-3 py-1.5 text-white" style={{ marginLeft: 'env(safe-area-inset-left)' }}>
          <p className="text-[11px] opacity-80">Step {s.step + 1} of {c.steps.length} · tooth {c.tooth}{c.tooth < 30 ? ' (upper)' : ''}</p>
          <p className="text-sm font-bold">{step?.title}</p>
        </div>
        <WorkBar s={s} />
      </div>
    )
  const q = questionOf(s)
  const title = s.phase === 'history' ? `${c.patient.name}, ${c.patient.age}` : s.phase === 'exam' ? 'Examination' : s.phase === 'diagnosis' ? 'Your diagnosis' : s.phase === 'advice' ? 'Before the patient goes' : `Step ${s.step + 1} of ${c.steps.length}: ${step?.title}`
  return (
    <div data-testid="case-panel" data-phase={s.phase} className={'pointer-events-auto absolute inset-0 ' + (CLOSE_UP.includes(s.phase) ? '' : 'bg-gradient-to-r from-transparent to-black/30')}>
      <div className="absolute inset-y-0 right-0 flex w-[min(27rem,48%)] flex-col bg-sky-50/95 p-3 shadow-2xl" style={{ paddingRight: 'max(env(safe-area-inset-right), 0.75rem)' }}>
        <ol className="mb-1.5 flex gap-1">
          {PARTS.map((p, i) => {
            const at = PARTS.findIndex((x) => x.phases.includes(s.phase))
            return <li key={p.label} className={'flex-1 rounded-full py-0.5 text-center text-[10px] font-bold ' + (i < at ? 'bg-emerald-200 text-emerald-900' : i === at ? 'bg-blue-700 text-white' : 'bg-slate-200 text-slate-500')}>{p.label}</li>
          })}
        </ol>
        <p className="mb-1.5 text-base font-extrabold leading-tight text-slate-900">{title}</p>
        <div className="min-h-0 flex-1 overflow-y-auto" style={{ touchAction: 'pan-y' }}>
          {s.phase === 'history' && <History s={s} />}
          {s.phase === 'exam' && <Exam s={s} />}
          {s.phase === 'diagnosis' && (
            <>
              <Findings s={s} />
              <Options options={c.diagnosis.options} seed={c.id} wrong={wrong.list} done={!!s.note?.good} onPick={(o) => { if (o !== c.diagnosis.options[0]) wrong.add(o); play((x) => diagnose(x, o)) }} />
            </>
          )}
          {q && (
            <>
              <p className="mb-1.5 text-sm font-semibold leading-snug text-slate-800">{q.q}</p>
              <Options options={q.options} seed={q.q} wrong={wrong.list} done={!!s.note?.good} onPick={(o) => { if (o !== q.options[0]) wrong.add(o); play((x) => answer(x, o)) }} />
            </>
          )}
          {s.phase === 'pick' && <Tools s={s} />}
          <Note s={s} />
        </div>
        <Next s={s} label={{ history: 'Examine the mouth', exam: 'Decide on a diagnosis', pick: 'Start', advice: 'See the assessment' }[s.phase as string] ?? 'Continue'} />
      </div>
    </div>
  )
}
