import { create } from 'zustand'

export type Quality = 'auto' | 'high' | 'low'
export interface Settings {
  /** 0..1 */
  volume: number
  /** How far the camera turns for a drag: 0.5 slow, 1 normal, 2 fast. */
  look: number
  invert: boolean
  quality: Quality
  /** The technical read-out at the top right (frames a second, position). */
  readout: boolean
}
const KEY = 'dental-life.settings'
const NORMAL: Settings = { volume: 0.7, look: 1, invert: false, quality: 'auto', readout: false }

function read(): Settings {
  try {
    const s = JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Partial<Settings>
    return {
      volume: typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1 ? s.volume : NORMAL.volume,
      look: typeof s.look === 'number' && s.look >= 0.4 && s.look <= 2.5 ? s.look : NORMAL.look,
      invert: s.invert === true,
      quality: s.quality === 'high' || s.quality === 'low' ? s.quality : 'auto',
      readout: s.readout === true,
    }
  } catch {
    return NORMAL
  }
}

/** What the player has set; kept on the phone, apart from the saved game. */
export const useSettings = create<Settings & { set: (s: Partial<Settings>) => void }>()((set, get) => ({
  ...read(),
  set: (s) => {
    set(s)
    const { volume, look, invert, quality, readout } = get()
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ volume, look, invert, quality, readout }))
    } catch {
      /* the choice holds until the page is closed */
    }
  },
}))

/** The read-out is always there on test addresses (the browser tests read it). */
export const SHOW_READOUT = window.location.search.length > 1
