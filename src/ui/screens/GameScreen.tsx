import { GameCanvas } from '@/engine/GameCanvas'
import { TouchControls } from '@/controls/TouchControls'
import { useAppStore } from '@/state/useAppStore'
import { saveNow } from '@/save/storage'
import { useMapStore } from '@/state/useMapStore'
import { useCaseStore } from '@/state/useCaseStore'
import { CasePanel } from '@/ui/components/CasePanel'
import { LifePanels, NeedsHud, PhoneButton } from '@/ui/components/LifePanels'
import { ClassHud, GoalHud, HomeHud, TimetableButton } from '@/ui/components/ClassHud'
import { CharacterPreviewPanel } from '@/ui/components/CharacterPreviewPanel'
import { Diagnostics } from '@/ui/components/Diagnostics'
import { DriveHud } from '@/ui/components/DriveHud'
import { RotatePrompt } from '@/ui/components/RotatePrompt'
import { RouteHud } from '@/ui/components/RouteHud'
import { WakeOverlay } from '@/ui/components/WakeOverlay'
import { useWakeStore } from '@/state/useWakeStore'
import { RoutineHud, TaskHud } from '@/ui/components/RoutineHud'
import { CharacterShowcase } from '@/world/CharacterShowcase'
import { HomeScene } from '@/world/HomeScene'
import { NeighbourhoodScene } from '@/world/NeighbourhoodScene'
import { PlayableScene } from '@/world/PlayableScene'

/**
 * Add ?preview=1 to the address to open the Stage 2 character inspector (idle / walk / run and
 * four camera angles) instead of the playable scene.
 */
const QUERY = new URLSearchParams(window.location.search)
const PREVIEW_MODE = QUERY.has('preview')
/**
 * The neighbourhood (home, yard, lanes, Ninety Street) is the default scene since Stage 5.
 * ?scene=home opens the home alone (the Stage 4 tests run there) and ?scene=courtyard the Stage 3
 * test set (the movement and camera tests run there). ?at=x,z,deg starts at that spot and
 * ?routine=done skips the morning routine (both for testing). In the neighbourhood the car is parked
 * in the home lane; ?car=x,z,deg parks it elsewhere and ?drive=1 starts in the driver's seat.
 */
const SCENE = QUERY.get('scene')
const COURTYARD_MODE = SCENE === 'courtyard'
const HOME_ONLY_MODE = SCENE === 'home'

/** Loaded lazily (see App.tsx) so the heavy 3D code is only fetched when a game starts. */
export default function GameScreen() {
  const returnToMenu = useAppStore((state) => state.returnToMenu)
  const goal = useMapStore((s) => s.goal)
  // while she treats a patient the case takes the whole screen
  const treating = useCaseStore((s) => s.now !== null)

  // while she wakes up there is nothing to press
  const waking = useWakeStore((s) => s.phase !== null)

  return (
    <div className="fixed inset-0 overflow-hidden bg-sky-200">
      <GameCanvas>{PREVIEW_MODE ? <CharacterShowcase /> : COURTYARD_MODE ? <PlayableScene /> : HOME_ONLY_MODE ? <HomeScene /> : <NeighbourhoodScene />}</GameCanvas>

      {!treating && !waking && (
        <>
          {!PREVIEW_MODE && <TouchControls />}

          <div className="hud-top-safe pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-hud pointer-events-auto shrink-0 whitespace-nowrap"
                aria-label="Back to main menu"
                onClick={() => {
              saveNow()
              returnToMenu()
            }}
              >
                ☰ Menu
              </button>
              {!PREVIEW_MODE && !COURTYARD_MODE && !HOME_ONLY_MODE && <TimetableButton />}
              {!PREVIEW_MODE && !COURTYARD_MODE && !HOME_ONLY_MODE && <PhoneButton />}
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <Diagnostics />
              <NeedsHud />
            </div>
          </div>

          {!PREVIEW_MODE && !COURTYARD_MODE && <RoutineHud showPlace={!HOME_ONLY_MODE} />}

          {!PREVIEW_MODE && !COURTYARD_MODE && !HOME_ONLY_MODE && !goal && <RouteHud />}
          {!PREVIEW_MODE && !COURTYARD_MODE && !HOME_ONLY_MODE && !goal && <TaskHud />}

          {!PREVIEW_MODE && !COURTYARD_MODE && !HOME_ONLY_MODE && !goal && <ClassHud />}
          {!PREVIEW_MODE && !COURTYARD_MODE && !HOME_ONLY_MODE && !goal && <HomeHud />}
          {!PREVIEW_MODE && !COURTYARD_MODE && !HOME_ONLY_MODE && goal && <GoalHud />}

          {!PREVIEW_MODE && <DriveHud />}
        </>
      )}
      {treating && <CasePanel />}
      <LifePanels />
      {waking && <WakeOverlay />}

      {!PREVIEW_MODE && <RotatePrompt />}

      {PREVIEW_MODE && (
        <div className="hud-bottom-safe pointer-events-none absolute inset-x-0 bottom-0 flex justify-center">
          <CharacterPreviewPanel />
        </div>
      )}
    </div>
  )
}
