import { create } from 'zustand'
import type { Objective } from '@/life/objective'
import type { Way } from '@/map/walk'

/** What she does now and the way to it. Written four times a second by TaskMarker, read by the cards. */
export const useObjectiveStore = create<{ now: Objective | null; way: Way | null }>()(() => ({ now: null, way: null }))

// for the test scripts
;(window as unknown as { __task?: unknown }).__task = useObjectiveStore
