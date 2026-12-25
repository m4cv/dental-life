import { create } from 'zustand'
import { useSettings } from './useSettings'

/** `weak`: this phone cannot keep up (or the player chose low graphics): no traffic, no walkers, no mirrors. */
export const usePerf = create<{ weak: boolean }>()(() => ({ weak: useSettings.getState().quality === 'low' }))
