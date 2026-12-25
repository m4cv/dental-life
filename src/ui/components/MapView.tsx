import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { MAP_PLACES, lineTo, type GoalId, type MapPlace } from '@/map/places'
import { useMapStore } from '@/state/useMapStore'
import { usePlayerStore } from '@/state/usePlayerStore'
import { ASPHALT, HOUSE_RECTS, LOTS, PALMS, PAVING, PLOT, type Rect } from '@/street/streetLayout'
import { GARDEN, ISLAND, ROUTE_ASPHALT, ROUTE_LOTS, ROUTE_PAVING, UNI } from '@/streets/routeLayout'
import { CLINIC, UNI_BLOCKS, UNI_LAWNS, UNI_MAIN } from '@/university/uniLayout'
import { rigOrder } from '@/world/rigOrder'

const places = (): MapPlace[] => [...MAP_PLACES, { id: 'car', name: 'My car', icon: '🚙', x: rigOrder.car.x, z: rigOrder.car.z }]
export const placeOf = (id: GoalId): MapPlace => places().find((p) => p.id === id) as MapPlace

/** The town from above, drawn from the same data as the streets: north is up. Drag to move, buttons to zoom, tap a place to be guided there. */
export function MapView() {
  const ref = useRef<HTMLCanvasElement>(null)
  const x = usePlayerStore((s) => s.x)
  const z = usePlayerStore((s) => s.z)
  const { goal, set } = useMapStore()
  /** Pixels per metre, and the middle of the picture. */
  const [zoom, setZoom] = useState(2.6)
  const [mid, setMid] = useState<{ x: number; z: number }>({ x, z })
  const drag = useRef<{ x: number; y: number; mx: number; mz: number } | null>(null)

  const draw = useCallback(() => {
    const cv = ref.current
    const g = cv?.getContext('2d')
    if (!cv || !g) return
    const dpr = Math.min(2, window.devicePixelRatio)
    const W = cv.clientWidth
    const H = cv.clientHeight
    if (cv.width !== Math.round(W * dpr)) cv.width = Math.round(W * dpr)
    if (cv.height !== Math.round(H * dpr)) cv.height = Math.round(H * dpr)
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const X = (v: number) => W / 2 + (v - mid.x) * zoom
    const Y = (v: number) => H / 2 + (v - mid.z) * zoom
    const box = (r: Rect, c: string) => {
      g.fillStyle = c
      g.fillRect(X(r.x0), Y(r.z0), (r.x1 - r.x0) * zoom, (r.z1 - r.z0) * zoom)
    }
    g.fillStyle = '#e8dfc9'
    g.fillRect(0, 0, W, H)
    for (const r of [...PAVING, ...ROUTE_PAVING]) box(r, '#d9cfb8')
    for (const r of [...ASPHALT, ...ROUTE_ASPHALT]) box(r, '#ffffff')
    g.fillStyle = '#9cc58a'
    g.beginPath()
    g.arc(X(ISLAND.x), Y(ISLAND.z), ISLAND.r * zoom, 0, 7)
    g.fill()
    for (const l of [...LOTS, ...ROUTE_LOTS]) {
      box(l.rect, '#cdbf9f')
      g.strokeStyle = 'rgba(90,74,48,0.35)'
      g.lineWidth = 1
      g.strokeRect(X(l.rect.x0), Y(l.rect.z0), (l.rect.x1 - l.rect.x0) * zoom, (l.rect.z1 - l.rect.z0) * zoom)
    }
    box(GARDEN.rect, '#9cc58a')
    box({ x0: PLOT.x0, x1: PLOT.x1, z0: PLOT.z0, z1: PLOT.z1 }, '#e5cfa8')
    for (const r of HOUSE_RECTS) box(r, '#c9715d')
    box(UNI.compound, '#dfe6d2')
    for (const r of UNI_LAWNS) box(r, '#9cc58a')
    for (const b of UNI_BLOCKS) box(b.rect, '#7f9cc4')
    box(UNI_MAIN, '#5f82b5')
    box(CLINIC, '#4aa3a8')
    // the names of the big buildings, as on a real map
    if (zoom > 1.8) {
      g.fillStyle = '#5b4a2c'
      g.font = 'bold 11px "Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      for (const l of ROUTE_LOTS) if (l.name) g.fillText(l.name, X((l.rect.x0 + l.rect.x1) / 2), Y((l.rect.z0 + l.rect.z1) / 2))
    }
    g.fillStyle = '#7fae6e'
    if (zoom > 1.2) for (const p of PALMS) {
      g.beginPath()
      g.arc(X(p.x), Y(p.z), 1.1 * zoom, 0, 7)
      g.fill()
    }
    if (goal) {
      g.strokeStyle = '#1f5fbf'
      g.lineWidth = 4
      g.lineJoin = 'round'
      g.setLineDash([9, 6])
      g.beginPath()
      lineTo(x, z, placeOf(goal)).forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b))))
      g.stroke()
      g.setLineDash([])
    }
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (const p of places()) {
      const px = X(p.x)
      const py = Y(p.z)
      g.fillStyle = p.id === goal ? '#1f5fbf' : '#ffffff'
      g.strokeStyle = '#1f2937'
      g.lineWidth = 1.5
      g.beginPath()
      g.arc(px, py, 13, 0, 7)
      g.fill()
      g.stroke()
      g.font = '14px system-ui'
      g.fillStyle = '#000'
      g.fillText(p.icon, px, py + 1)
      if (zoom > 2) {
        g.font = 'bold 11px system-ui'
        g.lineWidth = 3
        g.strokeStyle = 'rgba(255,255,255,0.9)'
        g.strokeText(p.name, px, py + 22)
        g.fillStyle = '#1f2937'
        g.fillText(p.name, px, py + 22)
      }
    }
    g.font = 'italic bold 12px system-ui'
    g.fillStyle = 'rgba(60,60,60,0.8)'
    g.fillText('Al-Shaab Street', X(-60), Y(-420))
    g.save()
    g.translate(X(79), Y(-200))
    g.rotate(-Math.PI / 2)
    g.fillText('Ninety Street', 0, 0)
    g.restore()
    // she herself: an arrow that points where she looks
    g.save()
    g.translate(X(x), Y(z))
    g.rotate(Math.PI - rigOrder.heading)
    g.fillStyle = '#d6336c'
    g.strokeStyle = '#fff'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(0, -11)
    g.lineTo(8, 9)
    g.lineTo(0, 4)
    g.lineTo(-8, 9)
    g.closePath()
    g.fill()
    g.stroke()
    g.restore()
  }, [mid, zoom, x, z, goal])
  useEffect(draw, [draw])

  const down = (e: PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, mx: mid.x, mz: mid.z }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (d) setMid({ x: d.mx - (e.clientX - d.x) / zoom, z: d.mz - (e.clientY - d.y) / zoom })
  }
  const btn = 'min-h-10 min-w-10 rounded-lg bg-white font-bold shadow'
  return (
    <div className="flex h-[min(62vh,26rem)] gap-2">
      <div className="relative min-w-0 flex-1 overflow-hidden rounded-xl">
        <canvas ref={ref} data-testid="map" className="h-full w-full" style={{ touchAction: 'none' }} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} />
        <div className="absolute bottom-2 right-2 flex flex-col gap-1">
          <button type="button" aria-label="Zoom in" className={btn} onClick={() => setZoom((v) => Math.min(5, v * 1.5))}>+</button>
          <button type="button" aria-label="Zoom out" className={btn} onClick={() => setZoom((v) => Math.max(0.4, v / 1.5))}>−</button>
          <button type="button" aria-label="Centre on me" className={btn} onClick={() => setMid({ x, z })}>◎</button>
        </div>
      </div>
      <ul className="flex w-36 shrink-0 flex-col gap-1 overflow-y-auto">
        {places().map((p) => (
          <li key={p.id}>
            <button type="button" data-testid={`goal-${p.id}`} onClick={() => { set(goal === p.id ? null : p.id); setMid({ x: (x + p.x) / 2, z: (z + p.z) / 2 }) }}
              className={'min-h-10 w-full rounded-lg px-2 text-left text-xs font-semibold leading-tight ' + (goal === p.id ? 'bg-blue-700 text-white' : 'bg-white')}>
              {p.icon} {p.name}
            </button>
          </li>
        ))}
        {goal && <li><button type="button" data-testid="goal-none" className="min-h-10 w-full rounded-lg bg-slate-200 px-2 text-xs font-semibold" onClick={() => set(null)}>Stop guiding</button></li>}
      </ul>
    </div>
  )
}
