import { create } from 'zustand'
import type { SaveData } from '@/save/save'

export type Screen = 'menu' | 'game'

interface AppState {
  screen: Screen
  /** Smoothed frames-per-second, updated twice a second by the render loop. */
  fps: number
  /** The saved game to go on with; null = a new one. */
  load: SaveData | null
  startNewGame: () => void
  continueGame: (s: SaveData) => void
  returnToMenu: () => void
  setFps: (fps: number) => void
}

export const useAppStore = create<AppState>()((set) => ({
  screen: 'menu',
  fps: 0,
  load: null,
  startNewGame: () => set({ screen: 'game', fps: 0, load: null }),
  continueGame: (load) => set({ screen: 'game', fps: 0, load }),
  returnToMenu: () => set({ screen: 'menu' }),
  setFps: (fps) => set({ fps }),
}))
