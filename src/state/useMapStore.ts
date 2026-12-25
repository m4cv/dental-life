import { create } from 'zustand'
import type { GoalId } from '@/map/places'

/** The place she has chosen on the map (null: the day decides where the card points). */
export const useMapStore = create<{ goal: GoalId | null; set: (g: GoalId | null) => void }>()((set) => ({ goal: null, set: (goal) => set({ goal }) }))
