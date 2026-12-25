import type { Gesture } from '@/character/animations/pose'
import type { LifeSpotId, Spot } from '@/home/homeLayout'
import { formatClock, type Prompt } from '@/home/routine'
import { BEDTIME, SHOPS, isOpen } from '@/life/life'
import { canRest, homeTime, restMinutes } from '@/life/objective'
import { TALKERS } from '@/life/people'
import { shopOf, talkOf } from '@/life/places'
import { useAcademicStore } from '@/state/useAcademicStore'
import { useLifeStore } from '@/state/useLifeStore'
import { useWakeStore } from '@/state/useWakeStore'
import { useRoutineStore } from '@/state/useRoutineStore'

// What the places of daily life offer (Stage 12): the bed, the study table, dinner, the sofa, the shops and the people.

/** Game minutes the quiet things take; the clock runs with them. */
const MINUTES: Partial<Record<LifeSpotId, number>> = { study: 90, dinner: 30 }
const SECONDS: Partial<Record<LifeSpotId, number>> = { study: 9, dinner: 14, sofa: 6, bed: 6, wake: 10 }
const now = () => useRoutineStore.getState().routine.minutes
let from = 0
let resting = 0

export function lifePrompt(spot: Spot): Prompt | null {
  const id = spot.id as LifeSpotId
  const life = useLifeStore.getState()
  if (!life.on || life.panel) return null
  const t = now()
  const on = (label: string, note?: string, enabled = true): Prompt => ({ id, label, enabled, note })
  const shop = shopOf(id)
  if (shop) {
    const s = SHOPS[shop]
    return isOpen(shop, t) ? on(s.name) : on(s.name, `Open from ${formatClock(s.opens)} to ${formatClock(s.closes)}`, false)
  }
  const who = talkOf(id)
  if (who) return life.did.includes(`talk-${who}`) ? null : on(`Talk to ${TALKERS[who].name}`)
  // at home: only once the morning is over
  if (!useRoutineStore.getState().routine.doorOpen) return null
  const { day, record } = useAcademicStore.getState()
  const evening = homeTime({ day, record, routine: useRoutineStore.getState().routine })
  switch (id) {
    case 'bed':
      return t >= BEDTIME ? on('Go to sleep') : evening ? on('Go to sleep', `Too early: from ${formatClock(BEDTIME)}`, false) : null
    case 'study': {
      const n = life.did.filter((d) => d.startsWith('study-')).length
      return !evening || n >= 3 ? null : life.needs.energy < 12 ? on('Study', 'You are too tired to study', false) : on('Study')
    }
    case 'dinner':
      return t >= 17 * 60 + 30 && !life.did.includes('dinner') ? on('Have dinner') : null
    case 'sofa':
      return evening && canRest(life.did, t) ? on('Rest and watch TV') : null
    default:
      return null
  }
}

export function lifeAction(spot: Spot): { seconds: number; gesture: Gesture } {
  const id = spot.id as LifeSpotId
  return { seconds: SECONDS[id] ?? 0.35, gesture: id === 'dinner' ? 'eat' : id === 'bed' || id === 'study' || id === 'sofa' || id === 'wake' ? 'sit' : 'open' }
}
export function lifeStart(): void {
  from = now()
  resting = restMinutes(useLifeStore.getState().did, from)
}
export function lifeProgress(spot: Spot, p: number): void {
  const m = spot.id === 'sofa' ? resting : MINUTES[spot.id as LifeSpotId]
  if (m) useRoutineStore.getState().advanceTo(from + m * p)
}

export function lifeDone(spot: Spot): void {
  const id = spot.id as LifeSpotId
  const life = useLifeStore.getState()
  const say = useRoutineStore.getState().say
  const shop = shopOf(id)
  const who = talkOf(id)
  if (shop) return life.open({ kind: 'shop', shop })
  if (who) {
    life.mark(`talk-${who}`)
    return life.open({ kind: 'talk', who })
  }
  if (id === 'wake') return useWakeStore.getState().title()
  if (id === 'bed') return life.sleep()
  if (id === 'study') {
    life.mark(`study-${life.did.length}`)
    return life.study()
  }
  if (id === 'dinner') {
    const good = life.bag.includes('groceries')
    life.mark('dinner')
    life.lift(good ? { food: 75, mood: 14 } : { food: 55, mood: 5 })
    return say(good ? 'Rice with fish and fresh tomatoes. Exactly right.' : 'Dinner done. Bread, beans and tea.')
  }
  life.mark(`sofa-${life.did.length}`)
  life.lift({ mood: 12, energy: 7 })
  say(resting > 60 ? (useLifeStore.getState().did.includes('dinner') ? 'A good series, and it is getting late.' : 'A long, quiet afternoon. Dinner smells good.') : 'A quiet hour. You feel better.')
}
