import { useState } from 'react'
import '@fontsource/aref-ruqaa/arabic-700.css'
import '@fontsource/tajawal/arabic-500.css'
import '@fontsource/tajawal/arabic-700.css'
import { play, setVolume, unlock } from '@/audio/sound'
import { useSettings } from '@/state/useSettings'
import { OfflineLine } from '@/ui/components/OfflineNote'
import { useSealedPicture } from './sealed'
import student from './student.webp'
import './gift.css'

/** The words of the gift, as Mohammed wrote them. */
const TITLE = 'هدية من محمد'
const FOR = 'لأشطر وأحلى وأكيت دنتست بالحياة'
const LETTER = [
  'اللعبة تحاكي جدول د. شهد، التي تدرس في سنتها الرابعة وبدأت أول فصل تعالج فيه البيشنتس.',
  'تمت إضافة نفس الجدول الذي معها، بنفس عدد الأيام ونفس التوقيت.',
  'ساعد شهد عبر يومها، وجرّب كل أيام الأسبوع، وحاول أن تجمع أكبر قدر من الدرجات، لأن شهد تحب الدرجات العالية دائماً!',
]
const SIGNED = 'صُنع بكل حب، من محبّك'

const HEART = 'M12 21C5 15 2 11.6 2 7.8 2 4.6 4.5 2.5 7.2 2.5c2 0 3.8 1.1 4.8 3 1-1.9 2.8-3 4.8-3C19.5 2.5 22 4.6 22 7.8 22 11.6 19 15 12 21z'
const PETAL = 'M12 2c5 4 8 8.5 6 14-1.5 4-4 6-6 6s-4.5-2-6-6C4 10.5 7 6 12 2z'
const TOOTH = 'M7 2.500C4 2.5 2.5 5 3 8.500c.4 3 1.4 4.5 1.8 7.5.4 3 1 5.5 2.5 5.5 1.9 0 1.6-6 4.7-6s2.8 6 4.7 6c1.5 0 2.1-2.5 2.5-5.5.4-3 1.4-4.5 1.8-7.5.5-3.5-1-6-4-6-2 0-3 1-5 1s-3-1-5-1z'
/** What drifts down behind the letter: always the same places, so nothing jumps when the page is drawn again. */
const FALLING = Array.from({ length: 22 }, (_, i) => ({
  d: [PETAL, HEART, PETAL, TOOTH][i % 4],
  color: ['#f2a9bb', '#e2577f', '#f7c6d2', '#ffffff'][i % 4],
  left: (i * 37 + 9) % 100,
  size: 12 + ((i * 7) % 13),
  time: 11 + ((i * 5) % 9),
  delay: -((i * 13) % 20),
  sway: i % 2 ? 26 : -30,
}))

/** The first thing anyone sees who opens the link: a wrapped gift. A tap lifts the lid, she looks out of the box, and the letter opens. */
export function GiftScreen({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const picture = useSealedPicture()
  const photo = picture !== 'none'
  /** The box is lower when the photograph is in it: the picture gets the room. */
  const h = photo ? 88 : 118
  const unwrap = () => {
    if (open) return
    // browsers allow sound only after a tap
    unlock()
    setVolume(useSettings.getState().volume)
    play('good', 0.7)
    setOpen(true)
  }
  return (
    <main dir="rtl" lang="ar" data-testid="gift" data-open={open} data-picture={typeof picture === 'string' ? picture : 'shown'} className={`gift safe-x safe-y${photo ? ' gift-photo' : ''}`} onClick={unwrap}>
      <div className="gift-fall" aria-hidden>
        {FALLING.map((f, i) => (
          <svg key={i} viewBox="0 0 24 24" width={f.size} height={f.size} style={{ left: `${f.left}%`, animationDuration: `${f.time}s`, animationDelay: `${f.delay}s`, ['--sway' as string]: `${f.sway}px` }}>
            <path d={f.d} fill={f.color} />
          </svg>
        ))}
      </div>

      <div className="gift-side">
        <button type="button" data-testid="gift-open" className="gift-box" aria-label="افتح الهدية" disabled={open}>
          <span className="gift-glow" aria-hidden />
          <span className="gift-window" aria-hidden>{picture !== 'wait' && <img src={picture === 'none' ? student : picture.url} alt="" draggable={false} />}</span>
          <svg className="gift-body" viewBox={`0 0 220 ${h + 12}`} aria-hidden>
            <rect x="16" y="6" width="188" height={h} rx="9" fill="#e4688b" />
            <rect x="16" y="6" width="188" height="20" fill="#c94a70" opacity="0.55" />
            <rect x="94" y="6" width="32" height={h} fill="#fff3e2" />
            <rect x="94" y="6" width="5" height={h} fill="#ecd3b4" />
            {(photo ? [[46, 50], [172, 48], [68, 74], [150, 76]] : [[48, 58], [172, 54], [60, 100], [160, 98]]).map(([x, y]) => <path key={x} d={HEART} transform={`translate(${x - 9} ${y - 9}) scale(0.8)`} fill="#f3a5ba" />)}
          </svg>
          <svg className="gift-lid" viewBox="0 0 220 100" aria-hidden>
            <path d="M110 62C78 58 52 40 60 21c7-16 36-6 50 41z" fill="#fff3e2" stroke="#e3c7a4" strokeWidth="2.5" />
            <path d="M110 62c32-4 58-22 50-41-7-16-36-6-50 41z" fill="#fff3e2" stroke="#e3c7a4" strokeWidth="2.5" />
            <rect x="6" y="60" width="208" height="34" rx="8" fill="#ee7d9d" />
            <rect x="92" y="60" width="36" height="34" fill="#fff3e2" />
            <rect x="97" y="49" width="26" height="20" rx="8" fill="#f6e0c4" stroke="#e3c7a4" strokeWidth="2" />
          </svg>
        </button>
      </div>

      <section className="gift-words">
        <h1>{TITLE}</h1>
        <h2>{FOR}</h2>
        {open ? (
          <>
            <div className="gift-letter">
              {LETTER.map((p) => <p key={p}>{p}</p>)}
              <p className="gift-signed">{SIGNED} <span aria-hidden>♥</span></p>
            </div>
            <button type="button" data-testid="gift-start" className="gift-start" onClick={(e) => { e.stopPropagation(); onDone() }}>ابدأ اللعبة</button>
          </>
        ) : (
          <p className="gift-hint">المس الهدية لتفتحها</p>
        )}
      </section>
      <OfflineLine lang="ar" className="gift-saved" />
    </main>
  )
}
