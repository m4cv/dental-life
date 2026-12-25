import { useState, type ReactNode } from 'react'
import { play, setVolume } from '@/audio/sound'
import { GAME } from '@/config/game'
import { useSettings, type Quality } from '@/state/useSettings'

const TABS = ['Settings', 'How to play', 'About'] as const

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex min-h-12 items-center justify-between gap-4 rounded-xl bg-white px-3 py-1.5 text-sm font-semibold"><span>{label}</span>{children}</label>
}

const HELP: [string, string][] = [
  ['Moving', 'Left thumb anywhere on the left half: walk. Right half: look around. Pinch: zoom. The round arrow turns the view behind her.'],
  ['Doing things', 'Walk close to something and tap the button that appears: the sink, the wardrobe, a chair, a shop door, a person.'],
  ['The morning', 'One thing at a time: the card on the left says what, the pink pin and the dots on the floor show where.'],
  ['Getting there', 'Your car stands in the lane. Left thumb steers, right thumb has gas and brake. Follow the arrow on the card, or choose a place on the map in your phone.'],
  ['Classes', 'Sit in the first row of the hall on the card. More than 30 minutes late and the door is shut. The lecturer asks a few questions at the end.'],
  ['The clinic', 'Wash your hands, put on mask and gloves, sit at your unit. Ask, examine, decide, then treat: drag the instrument over the rings, or press, hold and let go in the green window.'],
  ['The evening', 'Eat, study at the dining table, rest on the sofa, sleep from 18:00. Friday is free.'],
  ['The semester', 'Four weeks. Your grade book is in the phone. The game saves itself.'],
]

/** Settings, help and credits: from the menu and from the phone. */
export function SettingsPanel({ start = 'Settings' }: { start?: (typeof TABS)[number] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>(start)
  const s = useSettings()
  return (
    <div className="text-slate-900">
      <div className="mb-2 flex gap-1">
        {TABS.map((t) => <button key={t} type="button" onClick={() => setTab(t)} className={'min-h-9 flex-1 rounded-full text-xs font-bold ' + (tab === t ? 'bg-blue-700 text-white' : 'bg-white')}>{t}</button>)}
      </div>
      {tab === 'Settings' && (
        <div className="grid gap-1.5">
          <Row label="Sound">
            <input data-testid="set-volume" type="range" min={0} max={1} step={0.05} value={s.volume} className="h-8 w-44" onChange={(e) => { s.set({ volume: Number(e.target.value) }); setVolume(Number(e.target.value)) }} onPointerUp={() => play('click')} />
          </Row>
          <Row label="Speed of looking around"><input type="range" min={0.4} max={2.5} step={0.1} value={s.look} className="h-8 w-44" onChange={(e) => s.set({ look: Number(e.target.value) })} /></Row>
          <Row label="Turn up and down the other way"><input type="checkbox" checked={s.invert} className="h-6 w-6" onChange={(e) => s.set({ invert: e.target.checked })} /></Row>
          <Row label="Graphics">
            <span className="flex gap-1">
              {(['low', 'auto', 'high'] as Quality[]).map((q) => <button key={q} type="button" data-testid={`quality-${q}`} onClick={() => s.set({ quality: q })} className={'min-h-9 rounded-lg px-3 text-xs font-bold ' + (s.quality === q ? 'bg-blue-700 text-white' : 'bg-slate-200')}>{{ low: 'Low', auto: 'Automatic', high: 'High' }[q]}</button>)}
            </span>
          </Row>
          <p className="px-1 text-[11px] text-slate-600">Graphics change when the game is opened again from the menu. Low is for phones that get hot or slow: no shadows, no traffic, no mirrors.</p>
          <Row label="Show frames per second and position"><input type="checkbox" checked={s.readout} className="h-6 w-6" onChange={(e) => s.set({ readout: e.target.checked })} /></Row>
        </div>
      )}
      {tab === 'How to play' && (
        <dl className="grid gap-1.5 sm:grid-cols-2">
          {HELP.map(([t, d]) => <div key={t} className="rounded-xl bg-white px-3 py-2"><dt className="text-sm font-bold">{t}</dt><dd className="text-xs leading-snug text-slate-700">{d}</dd></div>)}
        </dl>
      )}
      {tab === 'About' && (
        <div className="grid gap-2 rounded-xl bg-white px-3 py-2 text-xs leading-snug text-slate-700">
          <p><b>{GAME.title}</b> {GAME.version}. A game about a year in the life of a dental student in Aden.</p>
          <p>The patients, the friends and the shops are invented. The cases follow common teaching, with shortened times: they are practice for the mind, not a clinical guideline, and not medical advice.</p>
          <p>People: made from the MakeHuman base body (CC0). Built with three.js, React and Vite (MIT). Sounds, streets, rooms, instruments and teeth are made in code for this game.</p>
          <p>Your progress stays on this phone, in this browser. Nothing is sent anywhere.</p>
        </div>
      )}
    </div>
  )
}
