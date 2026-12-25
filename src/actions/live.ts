import type { Spot } from '../home/homeLayout.ts'

/** What she is doing right now. Written by PlayerRig every frame, read by whatever takes part: her hands, the things she holds, a tap, a wardrobe door. */
export const live: { id: Spot['id'] | null; p: number; seconds: number; /** Her model has loaded and stands in the scene. */ ready: boolean } = { id: null, p: 0, seconds: 1, ready: false }
