// The finger on the picture of the mouth, and what the work of a step has come to so far. The finger is plain mutable state (it
// changes many times a second); what the panel shows is a small store, written a few times a second.
import { create } from 'zustand'
import { play } from '@/audio/sound'

export const finger = { x: 0, y: 0, down: false }

interface WorkRead {
  /** The gauge of a `hold` step (in its own unit), and the share done of a `rub` step. */
  gauge: number
  done: number
  /** A short remark: a slip, or how the last hold went. */
  said: { good: boolean; text: string; id: number } | null
}
export const useWorkStore = create<WorkRead>()(() => ({ gauge: 0, done: 0, said: null }))

let id = 0
export const remark = (good: boolean, text: string): void => {
  play(good ? 'good' : 'bad')
  useWorkStore.setState({ said: { good, text, id: ++id } })
}

/** Which instrument is in the hand and whether it is working now (for the sound). */
export const toolNoise: { id: string | null; on: boolean } = { id: null, on: false }
