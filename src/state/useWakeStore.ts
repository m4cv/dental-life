import { create } from 'zustand'
import { SAVING } from '@/save/saving'
import { rigOrder } from '@/world/rigOrder'

interface WakeStore {
  /** `sleep`: she wakes up, `title`: she stands and the words are on the screen; null: the player has her. */
  phase: 'sleep' | 'title' | null
  /** The day starts with her asleep in bed. Does nothing for the test addresses and the browser tests (?wake shows it anyway). */
  begin: () => void
  title: () => void
  /** A tap: the scene jumps to its end, then the words go. */
  tap: () => void
  end: () => void
}

const QUERY = new URLSearchParams(window.location.search)
const SHOW = QUERY.has('wake') || (SAVING && !navigator.webdriver)

export const useWakeStore = create<WakeStore>()((set, get) => ({
  phase: null,
  begin: () => {
    if (!SHOW) return
    rigOrder.give({ wake: true })
    set({ phase: 'sleep' })
  },
  title: () => set({ phase: 'title' }),
  tap: () => {
    if (get().phase === 'sleep') rigOrder.give({ skip: true })
    else set({ phase: null })
  },
  end: () => set({ phase: null }),
}))
