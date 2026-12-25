// Materials that shine at night (street lamps, shop windows, lit signs): whoever makes one registers it, the sky sets how strong.
import type { MeshStandardMaterial } from 'three'

const all = new Set<{ m: MeshStandardMaterial; day: number; night: number }>()
/** Registers a material; returns it, so it can be used where it is made. */
export function glows<T extends MeshStandardMaterial>(m: T, day: number, night: number): T {
  const entry = { m, day, night }
  all.add(entry)
  m.addEventListener('dispose', () => all.delete(entry))
  m.emissiveIntensity = day
  return m
}
export function setGlow(k: number): void {
  for (const g of all) g.m.emissiveIntensity = g.day + (g.night - g.day) * k
}
