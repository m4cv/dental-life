import type { ToolId } from './tools.ts'

/** What the close-up of the mouth shows; every value runs from 0 to 1. */
export interface MouthLook {
  /** Decay on the biting surface (and the side, for a two-surface cavity). */
  caries: number
  cavity: number
  /** The access opening down to the canals. */
  access: number
  dam: number
  matrix: number
  etch: number
  bond: number
  fill: number
  temp: number
  gutta: number
  /** The tooth cut down for a crown, and the temporary crown over it. */
  prep: number
  crown: number
  cord: number
  putty: number
  /** The broken corner of a front tooth. */
  broken: number
  /** How far the tooth is loosened and lifted out, and what is in the socket. */
  loose: number
  out: number
  clot: number
  gauze: number
  stitches: number
  /** Around the whole arch. */
  inflamed: number
  plaque: number
  calculus: number
  recession: number
  blue: number
}

/** Places on and around the tooth she treats. */
export type Site = 'occlusal' | 'mesial' | 'distal' | 'buccal' | 'lingual' | 'gumBuccal' | 'gumLingual' | 'gumMesial' | 'gumDistal' | 'injection' | 'edge' | 'nextMesial' | 'nextDistal'

export interface Handling {
  /** `rub`: work the instrument over every site. `hold`: press at the site and let go inside the target window. */
  kind: 'rub' | 'hold'
  sites: Site[]
  /** rub: seconds of work per site. hold: seconds for the gauge to fill. */
  seconds: number
  /** hold only: what the gauge counts, from 0 to `max`, and the window to let go in. */
  gauge?: { unit: string; max: number; from: number; to: number }
  /** What to do, in a few words. */
  how: string
  /** The instrument cuts: touching anything else is a slip. */
  sharp?: boolean
}

export interface Step {
  id: string
  title: string
  tool: ToolId
  /** The other instruments offered with it. */
  others: ToolId[]
  /** Why this one: said after the choice. */
  why: string
  handling: Handling
  /** How the mouth looks when the step is finished (only what changes). */
  gives: Partial<MouthLook>
  /** A clinical question before the step. */
  ask?: Question
}

export interface Question {
  q: string
  /** The first one is right; they are shown in another order (see `shuffled` in engine.ts). */
  options: string[]
  because: string
}

export interface HistoryItem {
  id: string
  ask: string
  answer: string
  /** It changes the diagnosis or the safety of the treatment: a careful student asks it. */
  key: boolean
}

export interface ExamItem {
  id: string
  test: string
  finding: string
  key: boolean
  /** This test opens the radiograph. */
  xray?: boolean
}

export interface XrayLook {
  /** Which of the three teeth in the picture it is about is always the middle one. */
  caries?: 'occlusal' | 'distal' | 'deep'
  lesion?: boolean
  boneLoss?: number
  rootFilled?: boolean
  roots?: boolean
  incisor?: boolean
  missing?: boolean
}

export interface DentalCase {
  id: string
  subject: 'endo3' | 'opDent4' | 'fixedPros3' | 'remPros3' | 'oralSurg1' | 'perio1'
  title: string
  patient: { name: string; age: number; look: 'man' | 'woman' | 'abaya' }
  complaint: string
  history: HistoryItem[]
  exam: ExamItem[]
  xray: XrayLook
  diagnosis: { options: string[]; because: string }
  /** The tooth in FDI numbers, and the ones that are missing. */
  tooth: number
  missing?: number[]
  start: Partial<MouthLook>
  /** A cavity on the biting surface only, or running out to the far side. */
  box?: 'occlusal' | 'distal'
  steps: Step[]
  /** What the patient hears at the end. */
  advice: Question
}
