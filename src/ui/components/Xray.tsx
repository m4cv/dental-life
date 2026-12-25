import { useEffect, useRef } from 'react'
import type { XrayLook } from '@/clinic/types'

/** A periapical radiograph drawn in code: three teeth in bone, and what is wrong with the middle one. */
export function Xray({ look, upper = false }: { look: XrayLook; upper?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    const g = cv?.getContext('2d')
    if (!cv || !g) return
    const W = cv.width
    const H = cv.height
    g.fillStyle = '#050608'
    g.fillRect(0, 0, W, H)
    const crest = H * (0.44 + 0.2 * (look.boneLoss ?? 0))
    // bone: a mesh of fine bright strands, denser along the crest
    const bone = g.createLinearGradient(0, crest, 0, H)
    bone.addColorStop(0, '#8b8d90')
    bone.addColorStop(0.08, '#5d6063')
    bone.addColorStop(1, '#484b4e')
    g.fillStyle = bone
    g.beginPath()
    g.moveTo(0, crest + 6)
    for (let x = 0; x <= W; x += 6) g.lineTo(x, crest + 4 * Math.sin(x * 0.07))
    g.lineTo(W, H)
    g.lineTo(0, H)
    g.fill()
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 900; i++) {
      const x = rnd() * W
      const y = crest + 8 + rnd() * (H - crest)
      g.strokeStyle = rnd() > 0.5 ? 'rgba(190,192,196,0.16)' : 'rgba(0,0,0,0.2)'
      g.beginPath()
      g.arc(x, y, 3 + rnd() * 7, rnd() * 6, rnd() * 6 + 2)
      g.stroke()
    }
    const incisor = !!look.incisor
    const pitch = incisor ? W * 0.27 : W * 0.36
    const wide = incisor ? W * 0.115 : W * 0.155
    const top = H * 0.1
    const neck = H * 0.4
    const tip = H * 0.9
    const root = (cx: number, dx: number, w: number) => {
      const p = new Path2D()
      p.moveTo(cx + dx * 0.55 - w, neck - 4)
      p.bezierCurveTo(cx + dx - w, neck + (tip - neck) * 0.5, cx + dx * 1.25 - w * 0.5, tip - 14, cx + dx * 1.3, tip)
      p.bezierCurveTo(cx + dx * 1.35 + w * 0.6, tip - 14, cx + dx + w, neck + (tip - neck) * 0.5, cx + dx * 0.55 + w, neck - 4)
      p.closePath()
      return p
    }
    for (const i of [-1, 0, 1]) {
      const mid = i === 0
      const cx = W / 2 + i * pitch
      if (look.missing && i >= 0) continue
      const roots = incisor ? [root(cx, 0, wide * 0.62)] : [root(cx, -wide * 0.55, wide * 0.36), root(cx, wide * 0.55, wide * 0.36)]
      // the thin dark line of the ligament around each root
      for (const r of roots) {
        g.strokeStyle = 'rgba(8,9,10,0.8)'
        g.lineWidth = mid && look.caries === 'deep' ? 5 : 3.5
        g.stroke(r)
        g.fillStyle = '#9a9da0'
        g.fill(r)
      }
      if (mid && look.lesion)
        for (const s of [-1, 1]) {
          const x = cx + s * wide * 0.72
          const d = g.createRadialGradient(x, tip - 4, 3, x, tip - 4, 30)
          d.addColorStop(0, 'rgba(6,7,8,0.95)')
          d.addColorStop(0.7, 'rgba(10,11,12,0.8)')
          d.addColorStop(1, 'rgba(10,11,12,0)')
          g.fillStyle = d
          g.beginPath()
          g.arc(x, tip - 4, 30, 0, 7)
          g.fill()
        }
      // crown: bright enamel over grey dentine
      const crown = new Path2D()
      crown.moveTo(cx - wide * 0.86, neck)
      crown.bezierCurveTo(cx - wide * 1.2, neck - 40, cx - wide * 1.08, top + 12, cx - wide * 0.86, top + 5)
      if (incisor) crown.lineTo(cx + wide * 0.86, top + 5)
      else {
        crown.quadraticCurveTo(cx - wide * 0.5, top - 6, cx, top + 12)
        crown.quadraticCurveTo(cx + wide * 0.5, top - 6, cx + wide * 0.86, top + 5)
      }
      crown.bezierCurveTo(cx + wide * 1.08, top + 12, cx + wide * 1.2, neck - 40, cx + wide * 0.86, neck)
      crown.closePath()
      g.fillStyle = '#dcdee0'
      g.fill(crown)
      g.save()
      g.clip(crown)
      g.fillStyle = '#a4a7aa'
      g.beginPath()
      g.ellipse(cx, neck + 8, wide * 0.92, neck - top - (incisor ? 12 : 22), 0, 0, 7)
      g.fill()
      g.restore()
      // the pulp and the canals
      const filled = mid && look.rootFilled
      g.strokeStyle = filled ? '#fbfbfb' : '#3a3d40'
      g.fillStyle = filled ? '#fbfbfb' : '#3a3d40'
      g.lineWidth = filled ? 5 : 3
      if (!incisor) g.fillRect(cx - wide * 0.42, neck - 26, wide * 0.84, filled ? 16 : 13)
      for (const s of incisor ? [0] : [-1, 1]) {
        g.beginPath()
        g.moveTo(cx + s * wide * 0.34, neck - 22)
        g.quadraticCurveTo(cx + s * wide * 0.6, (neck + tip) / 2, cx + s * wide * 0.7, tip - (filled ? 6 : 10))
        g.stroke()
      }
      if (filled) g.fillRect(cx - wide * 0.55, top + 10, wide * 1.1, 34)
      if (mid && look.caries) {
        const at = look.caries === 'distal' ? [cx + wide * 0.9, neck - 40, 20, 17] : [cx + 2, top + 24, wide * (look.caries === 'deep' ? 0.72 : 0.5), look.caries === 'deep' ? 34 : 18]
        const d = g.createRadialGradient(at[0], at[1], 2, at[0], at[1], Math.max(at[2], at[3]))
        d.addColorStop(0, 'rgba(12,13,14,0.98)')
        d.addColorStop(0.65, 'rgba(22,24,26,0.85)')
        d.addColorStop(1, 'rgba(30,32,34,0)')
        g.fillStyle = d
        g.beginPath()
        g.ellipse(at[0], at[1], at[2], at[3], 0, 0, 7)
        g.fill()
      }
    }
    // film grain
    const img = g.getImageData(0, 0, W, H)
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (rnd() - 0.5) * 22
      for (let k = 0; k < 3; k++) img.data[i + k] += n
    }
    g.putImageData(img, 0, 0)
    g.filter = 'blur(1.1px)'
    g.drawImage(cv, 0, 0)
  }, [look])
  return <canvas ref={ref} width={420} height={300} data-testid="xray" style={upper ? { transform: 'scaleY(-1)' } : undefined} className="w-full rounded-lg border-4 border-slate-900" />
}
