// The way on foot from anywhere to a place, round walls and furniture (no React, no three.js): the free floor of an area is a grid,
// a flood fill from the goal gives the distance of every cell, and the way is read down it and pulled straight. One flood fill per
// goal, kept, so asking four times a second costs next to nothing.
import { PLAYER_RADIUS, pointBlocked, type Bounds, type Collider } from '../controls/movement.ts'
import { buildGrid, queryGrid, type ColliderGrid } from '../controls/spatial.ts'

export interface Point {
  x: number
  z: number
}
export interface Way {
  /** From where she stands to the goal, corner by corner. */
  points: Point[]
  /** Metres. */
  length: number
}
export interface Walk {
  has: (x: number, z: number) => boolean
  way: (from: Point, to: Point) => Way | null
}

const KEEP = 6

export function makeWalk(bounds: Bounds, colliders: readonly Collider[], cell: number): Walk {
  const nx = Math.ceil((bounds.maxX - bounds.minX) / cell)
  const nz = Math.ceil((bounds.maxZ - bounds.minZ) / cell)
  const clear = PLAYER_RADIUS + 0.03
  let free: Uint8Array | null = null
  const fields = new Map<string, Float32Array>()
  const cx = (i: number) => bounds.minX + (i + 0.5) * cell
  const cz = (j: number) => bounds.minZ + (j + 0.5) * cell
  const clampI = (x: number) => Math.min(nx - 1, Math.max(0, Math.floor((x - bounds.minX) / cell)))
  const clampJ = (z: number) => Math.min(nz - 1, Math.max(0, Math.floor((z - bounds.minZ) / cell)))
  const has = (x: number, z: number) => x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ

  const floor = (): Uint8Array => {
    if (free) return free
    const grid: ColliderGrid = buildGrid(colliders, bounds, 4, clear + 0.1)
    free = new Uint8Array(nx * nz)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) free[j * nx + i] = queryGrid(grid, cx(i), cz(j)).some((c) => pointBlocked(cx(i), cz(j), 0, c, clear)) ? 0 : 1
    return free
  }
  /** The nearest free cell to a point, within about a metre and a half (she may stand a hair from a chair). */
  const nearest = (x: number, z: number, ok: (k: number) => boolean): number => {
    const i0 = clampI(x)
    const j0 = clampJ(z)
    const r = Math.ceil(1.5 / cell)
    let best = -1
    let bd = Infinity
    for (let j = Math.max(0, j0 - r); j <= Math.min(nz - 1, j0 + r); j++) {
      for (let i = Math.max(0, i0 - r); i <= Math.min(nx - 1, i0 + r); i++) {
        const d = Math.hypot(cx(i) - x, cz(j) - z)
        if (d < bd && ok(j * nx + i)) {
          bd = d
          best = j * nx + i
        }
      }
    }
    return best
  }
  const field = (to: Point): Float32Array | null => {
    const f = floor()
    const goal = nearest(to.x, to.z, (k) => f[k] === 1)
    if (goal < 0) return null
    const key = String(goal)
    const kept = fields.get(key)
    if (kept) return kept
    const dist = new Float32Array(nx * nz).fill(Infinity)
    const queue = [goal]
    dist[goal] = 0
    for (let head = 0; head < queue.length; head++) {
      const k = queue[head]
      const i = k % nx
      const j = (k - i) / nx
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const a = i + di
          const b = j + dj
          if ((!di && !dj) || a < 0 || b < 0 || a >= nx || b >= nz) continue
          const n = b * nx + a
          // a diagonal step needs both of the cells beside it, so it never cuts a corner
          if (!f[n] || (di && dj && (!f[j * nx + a] || !f[b * nx + i]))) continue
          const d = dist[k] + (di && dj ? Math.SQRT2 : 1) * cell
          if (d < dist[n] - 1e-4) {
            dist[n] = d
            queue.push(n)
          }
        }
      }
    }
    if (fields.size >= KEEP) fields.delete(fields.keys().next().value as string)
    fields.set(key, dist)
    return dist
  }
  const sees = (a: Point, b: Point): boolean => {
    const f = floor()
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (cell * 0.5))
    for (let s = 1; s < n; s++) if (!f[clampJ(a.z + ((b.z - a.z) * s) / n) * nx + clampI(a.x + ((b.x - a.x) * s) / n)]) return false
    return true
  }

  return {
    has,
    way: (from, to) => {
      if (!has(from.x, from.z) || !has(to.x, to.z)) return null
      const dist = field(to)
      if (!dist) return null
      let k = nearest(from.x, from.z, (n) => dist[n] < Infinity)
      if (k < 0) return null
      const cells: Point[] = [{ x: from.x, z: from.z }]
      while (dist[k] > 0) {
        const i = k % nx
        const j = (k - i) / nx
        let next = k
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            const a = i + di
            const b = j + dj
            if (a < 0 || b < 0 || a >= nx || b >= nz) continue
            const n = b * nx + a
            if (dist[n] < dist[next] - 1e-5 && !(di && dj && (dist[j * nx + a] === Infinity || dist[b * nx + i] === Infinity))) next = n
          }
        }
        if (next === k) break
        k = next
        cells.push({ x: cx(k % nx), z: cz(Math.floor(k / nx)) })
      }
      cells.push({ x: to.x, z: to.z })
      // pull the string: from each corner straight to the farthest cell in sight
      const points = [cells[0]]
      for (let at = 0; at < cells.length - 1; ) {
        let far = at + 1
        while (far + 1 < cells.length && far - at < 160 && sees(cells[at], cells[far + 1])) far++
        points.push(cells[far])
        at = far
      }
      let length = 0
      for (let q = 1; q < points.length; q++) length += Math.hypot(points[q].x - points[q - 1].x, points[q].z - points[q - 1].z)
      return { points, length }
    },
  }
}

/** The point `metres` along a way. */
export function along(points: readonly Point[], metres: number): Point {
  let left = metres
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const d = Math.hypot(b.x - a.x, b.z - a.z)
    if (left <= d) return { x: a.x + ((b.x - a.x) * left) / (d || 1), z: a.z + ((b.z - a.z) * left) / (d || 1) }
    left -= d
  }
  return points[points.length - 1]
}
