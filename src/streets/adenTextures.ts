// Pictures for the look of Aden, drawn in code: cream stone with arched windows and coloured fanlights, balconies, blue glass,
// unfinished concrete, Arabic shop signs, black-and-white kerbs, dusty ground. They follow the satellite pictures of Ninety Street and
// the general character of the town; they are not photographs of a real building.
import type { CanvasTexture } from 'three'
import { finish, make, mottle, plaster, rng } from '../street/streetTextures.ts'

export const STONES = ['#e2d3b2', '#d3bd95', '#efe8d9'] as const
const FAN = ['#c23b32', '#2f63b5', '#e2a52e', '#2f8f57'] as const
const ARABIC = '"Noto Naskh Arabic","Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif'

function glass(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, top = '#4a6f93', low = '#1c2c3b'): void {
  const f = g.createLinearGradient(x, y, x + w * 0.6, y + h)
  f.addColorStop(0, top)
  f.addColorStop(0.55, '#2b4257')
  f.addColorStop(1, low)
  g.fillStyle = f
  g.fillRect(x, y, w, h)
  g.fillStyle = 'rgba(255,255,255,0.16)'
  g.beginPath()
  g.moveTo(x, y + h * 0.6)
  g.lineTo(x + w * 0.55, y)
  g.lineTo(x + w * 0.8, y)
  g.lineTo(x, y + h * 0.88)
  g.fill()
}

function courses(g: CanvasRenderingContext2D, w: number, h: number, step: number, seed: number): void {
  const r = rng(seed)
  for (let y = 0, k = 0; y < h; y += step, k++) {
    for (let x = -((k % 2) * step); x < w; x += step * 2) {
      g.fillStyle = r() < 0.5 ? `rgba(120,95,55,${0.03 + r() * 0.07})` : `rgba(255,248,230,${r() * 0.12})`
      g.fillRect(x, y, step * 2, step)
    }
    g.fillStyle = 'rgba(95,75,45,0.22)'
    g.fillRect(0, y, w, 0.9)
    for (let x = (k % 2) * step; x < w; x += step * 2) g.fillRect(x, y, 0.8, step)
  }
}

/** One bay (3.2 m) of a floor in cut stone: a window with a half-round fanlight of coloured glass in a white plaster frame. */
export function stoneBay(tint: number): CanvasTexture {
  const [c, g] = make(128, 128)
  plaster(g, 128, 128, STONES[tint % STONES.length], 501 + tint)
  courses(g, 128, 128, 10.66, 77 + tint)
  const [x, w, top, bottom] = [40, 48, 44, 104]
  const cx = x + w / 2
  g.fillStyle = '#f6f2e8'
  g.fillRect(x - 5, top - 2, w + 10, bottom - top + 6)
  g.beginPath()
  g.arc(cx, top, w / 2 + 5, Math.PI, 0)
  g.fill()
  FAN.forEach((f, i) => {
    g.fillStyle = f
    g.globalAlpha = 0.85
    g.beginPath()
    g.moveTo(cx, top)
    g.arc(cx, top, w / 2 - 1, Math.PI + (i * Math.PI) / 4, Math.PI + ((i + 1) * Math.PI) / 4)
    g.fill()
  })
  g.globalAlpha = 1
  g.strokeStyle = '#f6f2e8'
  g.lineWidth = 2.4
  for (let i = 1; i < 4; i++) {
    const a = Math.PI + (i * Math.PI) / 4
    g.beginPath()
    g.moveTo(cx, top)
    g.lineTo(cx + Math.cos(a) * (w / 2), top + Math.sin(a) * (w / 2))
    g.stroke()
  }
  g.beginPath()
  g.arc(cx, top, 9, Math.PI, 0)
  g.stroke()
  glass(g, x + 1, top + 4, w - 2, bottom - top - 5)
  g.fillStyle = '#f6f2e8'
  g.fillRect(cx - 1.3, top + 3, 2.6, bottom - top)
  g.fillRect(x - 8, bottom + 1, w + 16, 5)
  g.fillStyle = 'rgba(60,45,25,0.25)'
  g.fillRect(x - 8, bottom + 6, w + 16, 2.4)
  // the line of the floor
  g.fillStyle = 'rgba(255,250,236,0.55)'
  g.fillRect(0, 120, 128, 8)
  g.fillStyle = 'rgba(70,55,30,0.28)'
  g.fillRect(0, 118.4, 128, 1.6)
  return finish(c)
}

/** One bay behind a balcony: a wide glazed door with a grille beside it, plain painted walls. */
export function balconyBay(tint: number): CanvasTexture {
  const [c, g] = make(128, 128)
  plaster(g, 128, 128, ['#efe6d2', '#e2cfae', '#f3efe6'][tint % 3], 541 + tint)
  g.fillStyle = 'rgba(0,0,0,0.13)'
  g.fillRect(0, 0, 128, 9)
  g.fillStyle = ['#a9764c', '#8a5a3a', '#9aa4ad'][tint % 3]
  g.fillRect(0, 119, 128, 9)
  g.fillStyle = '#f4f1ea'
  g.fillRect(24, 22, 80, 97)
  glass(g, 28, 26, 72, 93, '#56738c')
  g.fillStyle = '#f4f1ea'
  g.fillRect(62, 26, 3.4, 93)
  g.fillRect(28, 48, 72, 2.6)
  // a curtain behind the left leaf
  g.fillStyle = 'rgba(236,222,196,0.42)'
  g.fillRect(28, 50, 22, 69)
  return finish(c)
}

/** Blue mirror glass in a grid of aluminium, as on the new banks and malls. */
export function curtainWall(): CanvasTexture {
  const [c, g] = make(128, 128)
  const r = rng(77)
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const k = r()
      const f = g.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64)
      f.addColorStop(0, k < 0.5 ? '#6fa3cc' : '#5b8fba')
      f.addColorStop(0.5, '#33638d')
      f.addColorStop(1, '#234765')
      g.fillStyle = f
      g.fillRect(i * 64, j * 64, 64, 64)
    }
  g.fillStyle = 'rgba(255,255,255,0.12)'
  g.beginPath()
  g.moveTo(0, 90)
  g.lineTo(90, 0)
  g.lineTo(120, 0)
  g.lineTo(0, 120)
  g.fill()
  g.fillStyle = '#d5dade'
  for (const k of [0, 64]) {
    g.fillRect(k - 1.6, 0, 3.2, 128)
    g.fillRect(0, k - 1.6, 128, 3.2)
  }
  g.fillRect(126.4, 0, 1.6, 128)
  g.fillRect(0, 126.4, 128, 1.6)
  return finish(c)
}

/** A floor that waits for money: a grey frame filled with hollow blocks, the window holes still empty. */
export function bareBay(): CanvasTexture {
  const [c, g] = make(128, 128)
  plaster(g, 128, 128, '#a9a59c', 601)
  const r = rng(31)
  for (let y = 12, k = 0; y < 118; y += 9, k++)
    for (let x = 10 - (k % 2) * 9; x < 118; x += 18) {
      g.fillStyle = `rgba(${120 + r() * 40},${115 + r() * 38},${104 + r() * 36},0.6)`
      g.fillRect(Math.max(10, x), y, Math.min(17, 118 - x), 8.2)
    }
  g.fillStyle = '#23211e'
  g.fillRect(42, 32, 44, 60)
  g.fillStyle = 'rgba(150,140,120,0.35)'
  g.fillRect(42, 32, 44, 6)
  g.fillStyle = '#b8b4aa'
  g.fillRect(0, 0, 10, 128)
  g.fillRect(118, 0, 10, 128)
  g.fillRect(0, 0, 128, 11)
  g.fillRect(0, 118, 128, 10)
  return finish(c)
}

/** Loose sand and gravel with the tracks of tyres. 6 m to a side. */
export function sandGround(): CanvasTexture {
  const [c, g] = make(256, 256)
  g.fillStyle = '#c9b48b'
  g.fillRect(0, 0, 256, 256)
  mottle(g, 256, 256, 23, 0.13, 40)
  const r = rng(41)
  for (let i = 0; i < 9000; i++) {
    const v = r()
    g.fillStyle = v < 0.45 ? 'rgba(110,88,55,0.28)' : v < 0.9 ? 'rgba(255,244,214,0.28)' : 'rgba(90,84,74,0.55)'
    const s = 0.4 + r() * (v > 0.9 ? 1.9 : 0.9)
    g.fillRect(r() * 256, r() * 256, s, s)
  }
  for (const x of [58, 128]) {
    g.strokeStyle = 'rgba(105,84,52,0.16)'
    g.lineWidth = 9
    g.beginPath()
    g.moveTo(x, 0)
    g.bezierCurveTo(x + 14, 80, x - 14, 170, x, 256)
    g.stroke()
  }
  return finish(c)
}

/** Old asphalt under a film of sand, as in the car parks beside the road. 5 m to a side. */
export function dustyGround(): CanvasTexture {
  const [c, g] = make(256, 256)
  g.fillStyle = '#a59b89'
  g.fillRect(0, 0, 256, 256)
  mottle(g, 256, 256, 29, 0.14, 44)
  const r = rng(43)
  for (let i = 0; i < 9000; i++) {
    const v = r()
    g.fillStyle = v < 0.5 ? 'rgba(72,68,62,0.3)' : 'rgba(226,208,170,0.34)'
    const s = 0.4 + r() * 1.1
    g.fillRect(r() * 256, r() * 256, s, s)
  }
  for (let i = 0; i < 9; i++) {
    const [x, y, s] = [40 + r() * 176, 40 + r() * 176, 14 + r() * 24]
    const f = g.createRadialGradient(x, y, 0, x, y, s)
    f.addColorStop(0, 'rgba(216,196,152,0.6)')
    f.addColorStop(1, 'rgba(216,196,152,0)')
    g.fillStyle = f
    g.fillRect(x - s, y - s, s * 2, s * 2)
  }
  return finish(c)
}

/** One bay of a ground floor of flats: stone, a window behind a white grille, a dark foot. */
export function gratedBay(tint: number): CanvasTexture {
  const [c, g] = make(128, 128)
  plaster(g, 128, 128, STONES[tint % STONES.length], 571 + tint)
  courses(g, 128, 128, 10.66, 91 + tint)
  g.fillStyle = '#f4f0e6'
  g.fillRect(33, 28, 62, 60)
  glass(g, 38, 33, 52, 50)
  g.strokeStyle = '#efece2'
  g.lineWidth = 2
  g.strokeRect(38, 33, 52, 50)
  for (let x = 46; x < 90; x += 8.6) {
    g.beginPath()
    g.moveTo(x, 33)
    g.lineTo(x, 83)
    g.stroke()
  }
  for (const y of [47, 68]) {
    g.beginPath()
    g.moveTo(38, y)
    g.lineTo(90, y)
    g.stroke()
  }
  g.fillStyle = 'rgba(98,76,50,0.6)'
  g.fillRect(0, 108, 128, 20)
  g.fillStyle = 'rgba(255,250,236,0.5)'
  g.fillRect(0, 0, 128, 5)
  return finish(c)
}

/** Kerb stones painted black and white, 2 m to a tile. */
export function kerbPaint(): CanvasTexture {
  const [c, g] = make(128, 64)
  g.fillStyle = '#e8e3d6'
  g.fillRect(0, 0, 64, 64)
  g.fillStyle = '#2b2a29'
  g.fillRect(64, 0, 64, 64)
  const r = rng(8)
  for (let i = 0; i < 700; i++) {
    g.fillStyle = r() < 0.6 ? 'rgba(190,168,128,0.35)' : 'rgba(60,55,48,0.25)'
    g.fillRect(r() * 128, r() * 64, 0.6 + r() * 2.4, 0.6 + r() * 1.6)
  }
  return finish(c)
}

/** The top of the roundabout seen from above: hedges that turn like a flower, as on the satellite picture of the real one. */
export function flowerIsland(): CanvasTexture {
  const [c, g] = make(256, 256)
  g.fillStyle = '#cdb78f'
  g.fillRect(0, 0, 256, 256)
  mottle(g, 256, 256, 3, 0.12, 20)
  g.translate(128, 128)
  for (let i = 0; i < 8; i++) {
    g.save()
    g.rotate((i * Math.PI) / 4)
    g.fillStyle = i % 2 ? '#6f8f4a' : '#5d8142'
    g.beginPath()
    g.moveTo(26, 0)
    g.bezierCurveTo(48, -46, 88, -52, 112, -20)
    g.bezierCurveTo(84, -26, 56, -14, 26, 0)
    g.fill()
    g.restore()
  }
  g.strokeStyle = '#efe7d4'
  g.lineWidth = 5
  g.beginPath()
  g.arc(0, 0, 24, 0, 7)
  g.stroke()
  g.beginPath()
  g.arc(0, 0, 117, 0, 7)
  g.stroke()
  return finish(c)
}

export interface SignText {
  text: string
  small?: string
  bg: string
  fg?: string
}

/** Many signs on one picture, one under the other: `rows` tells which part belongs to which. */
export function signSheet(rows: readonly SignText[], rowH: number): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = rowH * rows.length
  const g = c.getContext('2d')
  if (!g) throw new Error('2D canvas is not available')
  rows.forEach((s, i) => {
    const y = i * rowH
    const f = g.createLinearGradient(0, y, 0, y + rowH)
    g.fillStyle = s.bg
    g.fillRect(0, y, 1024, rowH)
    f.addColorStop(0, 'rgba(255,255,255,0.16)')
    f.addColorStop(1, 'rgba(0,0,0,0.22)')
    g.fillStyle = f
    g.fillRect(0, y, 1024, rowH)
    g.strokeStyle = 'rgba(255,255,255,0.55)'
    g.lineWidth = 4
    g.strokeRect(7, y + 7, 1010, rowH - 14)
    g.fillStyle = s.fg ?? '#ffffff'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.direction = 'rtl'
    g.font = `bold ${Math.round(rowH * (s.small ? 0.5 : 0.6))}px ${ARABIC}`
    g.fillText(s.text, 512, y + rowH * (s.small ? 0.4 : 0.53), 930)
    if (s.small) {
      g.direction = 'ltr'
      g.font = `bold ${Math.round(rowH * 0.22)}px "Segoe UI",Arial,sans-serif`
      g.fillText(s.small, 512, y + rowH * 0.79, 930)
    }
  })
  const t = finish(c)
  return t
}

export const SHOP_SIGNS: readonly SignText[] = [
  { text: 'مطعم ومندي', bg: '#9c2b22' },
  { text: 'صيدلية', small: 'PHARMACY', bg: '#17714a' },
  { text: 'صرافة وتحويلات', bg: '#1c3f7a', fg: '#ffd76a' },
  { text: 'اتصالات وإنترنت', bg: '#0f6e8c' },
  { text: 'عبايات وأقمشة', bg: '#5a2a55', fg: '#f7d7e2' },
  { text: 'سوبر ماركت', small: 'SUPERMARKET', bg: '#c24a12' },
  { text: 'بخور وعطور', bg: '#3b2616', fg: '#f0c66e' },
  { text: 'عسل دوعني', bg: '#c78a12', fg: '#2b1a08' },
  { text: 'حلويات عدنية', bg: '#b23a63' },
  { text: 'أجهزة كهربائية', small: 'ELECTRONICS', bg: '#23272e' },
  { text: 'مخبز', small: 'BAKERY', bg: '#8a5524' },
  { text: 'طاقة شمسية', small: 'SOLAR ENERGY', bg: '#123c63', fg: '#ffe27a' },
  { text: 'مفروشات', bg: '#35553d' },
  { text: 'عصائر وشاي عدني', bg: '#2f7d32' },
  { text: 'قطع غيار سيارات', bg: '#30343a', fg: '#ff9a3c' },
  { text: 'مكتبة وقرطاسية', bg: '#274a94' },
]
export const NAME_SIGNS: readonly SignText[] = [
  { text: 'المكتبة العالمية', bg: '#6b3a1e' },
  { text: 'مستشفى الريادة الدولي', bg: '#0f5f8f' },
  { text: 'جامعة الريادة', bg: '#1f4a78' },
  { text: 'عدن سنتر', small: 'للملابس الجاهزة', bg: '#a3262a' },
  { text: 'فندق طيبة', small: 'HOTEL', bg: '#1d5a45', fg: '#ffe9a8' },
  { text: 'السعيد للسيراميك', bg: '#7a2d1c' },
  { text: 'فندق اليمامة', small: 'HOTEL', bg: '#2b2f6b', fg: '#ffe9a8' },
  { text: 'ناينتي مول', small: '90 MALL', bg: '#17181c', fg: '#ffc24a' },
  { text: 'فندق سمو العرب', small: 'HOTEL', bg: '#6b2741', fg: '#ffe9a8' },
  { text: 'مدينة إنماء ↑', bg: '#0f4f9e' },
  { text: 'الشيخ عثمان ↑', bg: '#0f4f9e' },
  { text: 'مدينة الشعب ↑', bg: '#0f4f9e' },
  { text: 'المنصورة ↑', bg: '#0f4f9e' },
  { text: 'عدن ثغر اليمن الباسم', bg: '#0b6b7a' },
]
