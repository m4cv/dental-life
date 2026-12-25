// How the light of the day goes, as a pure function of the clock (Stage 12). Aden lies near the equator: the sun is up from about
// six to six all year, and dusk is short.
export type SkyId = 'day' | 'gold' | 'night'
export interface Daylight {
  sky: SkyId
  /** Where the sun (or the moon) stands, its strength outdoors and its colour. */
  sun: [number, number, number]
  power: number
  color: string
  /** How strongly the sky lights things outdoors and under a roof. */
  outdoors: number
  indoors: number
  fog: string
  /** 0 by day, 1 at night: lamps, shop windows, headlights. */
  lamps: number
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const ramp = (a: number, b: number, v: number) => Math.max(0, Math.min(1, (v - a) / (b - a)))

export function daylight(minutes: number): Daylight {
  const m = minutes % (24 * 60)
  const h = m / 60
  if (h >= 5.8 && h < 16.8) {
    // from low in the east over the south to the west
    const t = ramp(5.8, 17.5, h)
    const a = lerp(0.72, 2.55, t)
    return { sky: 'day', sun: [Math.cos(a) * 26, 6 + 13 * Math.sin(a) ** 0.8, 8], power: 2.7, color: h > 15.5 ? '#ffe9c4' : '#fff4e0', outdoors: 0.85, indoors: 0.5, fog: '#dfe6e6', lamps: 0 }
  }
  if (h >= 16.8 && h < 18.4) {
    const t = ramp(16.8, 18.4, h)
    return { sky: 'gold', sun: [-24, lerp(9, 3.5, t), 6], power: lerp(2.4, 0.7, t), color: t > 0.5 ? '#ff9f5e' : '#ffc081', outdoors: lerp(0.8, 0.5, t), indoors: 0.42, fog: '#e3b08c', lamps: ramp(0.35, 0.85, t) }
  }
  return { sky: 'night', sun: [-10, 20, -8], power: 0.38, color: '#9db7ff', outdoors: 0.42, indoors: 0.3, fog: '#131a2c', lamps: 1 }
}
