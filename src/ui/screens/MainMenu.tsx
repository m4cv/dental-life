import { useState } from 'react'
import { describeSave } from '@/save/save'
import { eraseSave, loadSave } from '@/save/storage'
import { DAYS } from '@/academics/timetable'
import { GAME } from '@/config/game'
import { requestLandscapeFullscreen } from '@/engine/orientation'
import { useAcademicStore } from '@/state/useAcademicStore'
import { useAppStore } from '@/state/useAppStore'
import { play, setVolume, unlock } from '@/audio/sound'
import { useSettings } from '@/state/useSettings'
import { SettingsPanel } from '@/ui/components/SettingsPanel'
import { OfflineLine } from '@/ui/components/OfflineNote'
import { ToothIcon } from '@/ui/components/ToothIcon'

/** Browsers allow sound only after a tap: the first button does it. */
const wakeSound = () => {
  unlock()
  setVolume(useSettings.getState().volume)
  play('good', 0.6)
}

export function MainMenu({ onGift }: { onGift: () => void }) {
  const [panel, setPanel] = useState<'Settings' | 'How to play' | null>(null)
  const startNewGame = useAppStore((state) => state.startNewGame)
  const day = useAcademicStore((state) => state.day)
  const setDay = useAcademicStore((state) => state.setDay)

  const [saved] = useState(loadSave)
  const [sure, setSure] = useState(false)
  const continueGame = useAppStore((state) => state.continueGame)

  const onNewGame = () => {
    if (saved && !sure) {
      setSure(true)
      return
    }
    eraseSave()
    wakeSound()
    // Called straight from the tap, as browsers require; never blocks the game if refused.
    void requestLandscapeFullscreen()
    startNewGame()
  }

  return (
    <main className="menu-bg safe-x safe-y fixed inset-0 flex flex-col items-center justify-between px-6 text-slate-900 landscape:flex-row landscape:justify-center landscape:gap-14">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center landscape:flex-none">
        <ToothIcon className="h-20 w-20 text-white drop-shadow-lg landscape:h-14 landscape:w-14" />
        <h1 className="text-5xl font-extrabold tracking-tight landscape:text-4xl">{GAME.title}</h1>
        <p className="max-w-xs text-base text-slate-700">{GAME.tagline}</p>
      </div>

      <div className="w-full max-w-sm pb-4 landscape:w-64 landscape:pb-0">
        {saved && (
          <button type="button" data-testid="btn-continue" className="btn-primary mb-3 w-full leading-tight" onClick={() => { wakeSound(); void requestLandscapeFullscreen(); continueGame(saved) }}>
            Continue
            <span className="block text-xs font-medium opacity-90">{describeSave(saved)}</span>
          </button>
        )}
        <p className="mb-1 text-center text-xs font-semibold text-slate-700">Day of the week to start on</p>
        <div className="mb-3 grid grid-cols-6 gap-1" role="radiogroup" aria-label="Day of the week to start on">
          {DAYS.map((d) => (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={day === d.id}
              data-testid={`day-${d.id}`}
              data-active={day === d.id}
              onClick={() => setDay(d.id)}
              className={'min-h-11 rounded-lg text-xs font-bold ' + (day === d.id ? 'bg-blue-700 text-white shadow' : 'bg-white/70 text-slate-800')}
            >
              {d.short}
            </button>
          ))}
        </div>
        <button type="button" className={saved ? 'btn-hud w-full !bg-slate-700' : 'btn-primary w-full'} onClick={onNewGame}>
          {sure ? 'Start over: the saved game is lost' : 'New Game'}
        </button>
      </div>

      <div className="flex gap-2 pb-6 landscape:absolute landscape:right-4 landscape:top-4 landscape:pb-0">
        <button type="button" data-testid="btn-gift" className="btn-hud" aria-label="Open the gift again" onClick={onGift}>🎁</button>
        <button type="button" data-testid="btn-help" className="btn-hud" onClick={() => setPanel('How to play')}>How to play</button>
        <button type="button" data-testid="btn-settings" className="btn-hud" onClick={() => setPanel('Settings')}>Settings</button>
      </div>
      {panel && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-3">
          <div className="flex max-h-full w-full max-w-2xl flex-col rounded-2xl bg-sky-50 p-3 shadow-2xl">
            <div className="min-h-0 flex-1 overflow-y-auto" style={{ touchAction: 'pan-y' }}><SettingsPanel key={panel} start={panel} /></div>
            <button type="button" data-testid="panel-close" className="btn-primary mt-2 !min-h-11 !text-base" onClick={() => setPanel(null)}>Done</button>
          </div>
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-center gap-x-3 text-xs text-slate-700 landscape:absolute landscape:bottom-2">
        <span>v{GAME.version}</span>
        <OfflineLine />
      </footer>
    </main>
  )
}
