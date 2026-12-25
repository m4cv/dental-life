import { useEffect, useState } from 'react'
import { useOffline } from '@/engine/offline'

const WORDS = {
  en: { saving: (n: number) => `Saving the game on this phone… ${n}%`, ready: '✓ Saved on this phone: opens without internet', update: 'A new version is ready. Tap to open it' },
  ar: { saving: (n: number) => `يتم حفظ اللعبة في الجوال… ${n}%`, ready: '✓ حُفظت اللعبة: الآن تفتح بدون إنترنت', update: 'نسخة جديدة جاهزة. المس هنا لتفتحها' },
}

/** One line in the menu and on the gift: how far the copy on the phone is. */
export function OfflineLine({ lang = 'en', className = '' }: { lang?: 'en' | 'ar'; className?: string }) {
  const { state, part } = useOffline()
  if (state === 'off') return null
  const w = WORDS[lang]
  if (state === 'update')
    return (
      <button type="button" data-testid="offline-line" data-state={state} className={`${className} font-bold underline`} onClick={(e) => { e.stopPropagation(); window.location.reload() }}>{w.update}</button>
    )
  return <p data-testid="offline-line" data-state={state} className={className}>{state === 'saving' ? w.saving(Math.floor(part * 100)) : w.ready}</p>
}

/** During the game: said once, at the moment the copy is complete. */
export function OfflineToast() {
  const now = useOffline((s) => s.fresh && s.state === 'ready')
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!now) return
    const t = window.setTimeout(() => setGone(true), 9000)
    return () => window.clearTimeout(t)
  }, [now])
  if (!now || gone) return null
  return (
    <div data-testid="offline-toast" role="status" className="pointer-events-none fixed inset-x-0 bottom-3 z-50 flex justify-center">
      <p className="rounded-2xl bg-emerald-700/95 px-4 py-2 text-center text-sm font-semibold text-white shadow-lg">✓ The game is saved on this phone. It now opens without internet.</p>
    </div>
  )
}
