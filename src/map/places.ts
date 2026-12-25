// The places she can choose on the map (Stage 13) and the way to them along the streets. Pure.
import { STREET_SHOPS } from '../life/places.ts'
import { HOME_ROUTE } from '../streets/homeRoute.ts'
import { UNI } from '../streets/routeLayout.ts'

export type GoalId = 'home' | 'university' | 'cafe' | 'market' | 'books' | 'car'
export interface MapPlace {
  id: GoalId
  name: string
  icon: string
  x: number
  z: number
}
export const MAP_PLACES: MapPlace[] = [
  { id: 'home', name: 'Home', icon: '🏠', x: 2.5, z: 2 },
  { id: 'university', name: 'University', icon: '🎓', x: UNI.gate.cx, z: UNI.arrival.z },
  ...STREET_SHOPS.map((s): MapPlace => ({ id: s.id, name: s.sign, icon: { cafe: '☕', market: '🛒', books: '📚' }[s.id], x: 66, z: s.z })),
]

const LEGS = HOME_ROUTE.reduce<number[]>((a, p, i) => [...a, i ? a[i - 1] + Math.hypot(p[0] - HOME_ROUTE[i - 1][0], p[1] - HOME_ROUTE[i - 1][1]) : 0], [])
const TOTAL = LEGS[LEGS.length - 1]
function point(s: number): [number, number] {
  const t = Math.max(0, Math.min(TOTAL, s))
  let i = 1
  while (i < LEGS.length - 1 && LEGS[i] < t) i++
  const k = (t - LEGS[i - 1]) / (LEGS[i] - LEGS[i - 1] || 1)
  return [HOME_ROUTE[i - 1][0] + (HOME_ROUTE[i][0] - HOME_ROUTE[i - 1][0]) * k, HOME_ROUTE[i - 1][1] + (HOME_ROUTE[i][1] - HOME_ROUTE[i - 1][1]) * k]
}
function project(x: number, z: number): { s: number; off: number } {
  let best = { s: 0, off: Infinity }
  for (let s = 0; s <= TOTAL; s += 1.5) {
    const [a, b] = point(s)
    const off = Math.hypot(a - x, b - z)
    if (off < best.off) best = { s, off }
  }
  return best
}
/** The next point on the way from (x, z) to a place, and the metres left: along the streets, and straight there for the last bit. */
export function wayTo(x: number, z: number, to: { x: number; z: number }): { aim: { x: number; z: number }; remaining: number } {
  const me = project(x, z)
  const goal = project(to.x, to.z)
  const direct = Math.hypot(to.x - x, to.z - z)
  const along = Math.abs(goal.s - me.s)
  if (along < 14 || direct < 12) return { aim: to, remaining: direct }
  const [ax, az] = point(me.s + Math.sign(goal.s - me.s) * Math.min(14, along))
  return { aim: { x: ax, z: az }, remaining: me.off + along + goal.off }
}
/** The street line from her to the place, for drawing it on the map. */
export function lineTo(x: number, z: number, to: { x: number; z: number }): [number, number][] {
  const a = project(x, z).s
  const b = project(to.x, to.z).s
  const out: [number, number][] = [[x, z]]
  const n = Math.ceil(Math.abs(b - a) / 6)
  for (let i = 0; i <= n; i++) out.push(point(a + ((b - a) * i) / Math.max(1, n)))
  out.push([to.x, to.z])
  return out
}
