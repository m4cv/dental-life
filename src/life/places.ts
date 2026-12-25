// Where daily life happens (Stage 12): the spots at home, the three shops on Ninety Street, the kiosk and the people. Pure data.
import type { LifeSpotId, Spot } from '../home/homeLayout.ts'
import type { ShopId } from './life.ts'
import type { TalkId } from './people.ts'

const W = -Math.PI / 2
const E = Math.PI / 2
const N = Math.PI
const S = (id: LifeSpotId, x: number, z: number, heading: number, radius: number): Spot => ({ id, x, z, heading, radius })

/** The shop fronts on the west pavement of Ninety Street: the wall is at x 64 and they look east. */
export const STREET_SHOPS: { id: Exclude<ShopId, 'kiosk'>; z: number; w: number; sign: string; arabic: string; color: string }[] = [
  { id: 'cafe', z: -2.2, w: 6, sign: 'Crater Café', arabic: 'مقهى كريتر', color: '#7a4a24' },
  { id: 'market', z: 14.6, w: 6.4, sign: 'Al-Noor Grocery', arabic: 'بقالة النور', color: '#1f7a45' },
  { id: 'books', z: 22, w: 6, sign: 'Al-Hikma Bookshop', arabic: 'مكتبة الحكمة', color: '#28508f' },
]
/** The counter under the west canopy of the courtyard. */
export const KIOSK = { x0: -171.6, x1: -168.6, z0: -520.6, z1: -520.0, h: 1.05 }

export const LIFE_SPOTS: Spot[] = [
  // waking up is not chosen, so nothing is within its reach
  S('wake', 4.62, -4.62, W, -1),
  S('bed', 4.72, -4.45, W, 0.75),
  S('study', 2.52, -7.62, N, 0.7),
  S('dinner', 4.86, -7.66, N, 0.8),
  S('sofa', 1.25, -2.4, E, 0.8),
  ...STREET_SHOPS.map((s) => S(`shop-${s.id}` as LifeSpotId, 65.2, s.z, W, 1.6)),
  S('shop-kiosk', (KIOSK.x0 + KIOSK.x1) / 2, -519.35, N, 1.3),
  S('talk-friend', -163.7, -502.05, N - 0.2, 1.1),
  S('talk-classmate', -180.45, -501.2, W, 0.95),
  S('talk-guard', -155.35, -479.9, -2.3, 1.2),
  S('talk-clerk', -141.1, -482.6, N, 0.9),
  S('talk-doctor', -191.45, -487.6, W, 1.0),
]
export const isLifeSpot = (id: Spot['id']): id is LifeSpotId => LIFE_SPOTS.some((s) => s.id === id)
export const shopOf = (id: LifeSpotId): ShopId | null => (id.startsWith('shop-') ? (id.slice(5) as ShopId) : null)
export const talkOf = (id: LifeSpotId): TalkId | null => (id.startsWith('talk-') ? (id.slice(5) as TalkId) : null)
