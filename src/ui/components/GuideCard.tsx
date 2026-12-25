import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Keeps the turning arrow on the shortest way round: 179° then −179° is a 2° turn, not a spin. */
export function useUnwrapped(deg: number): number {
  const shown = useRef(deg)
  const diff = ((((deg - shown.current) % 360) + 540) % 360) - 180
  const next = shown.current + diff
  useEffect(() => {
    shown.current = next
  }, [next])
  return next
}

/** How long the words stay when there is something new to say. */
const WORDS_MS = 4500

/**
 * The guide: a small arrow and the metres left, up under the clock where it hides neither her nor the road. The words
 * show for a few seconds when they change (or when the pill is tapped), then only the arrow stays. The words remain
 * in the page for screen readers.
 */
export function GuideCard({ testId, data, arrow, fill, short, title, lines = [], news, extra, tint = 'bg-black/40', quiet = false }: {
  testId: string
  data?: Record<string, string | number>
  /** Degrees, or null for a card without a direction. */
  arrow: number | null
  fill: string
  /** What always shows: the distance. */
  short: string
  title: string
  lines?: (string | false)[]
  /** The words show again whenever this changes. */
  news: string
  extra?: ReactNode
  tint?: string
  /** Only the arrow and the metres (the words stand elsewhere already); a tap still shows them. */
  quiet?: boolean
}) {
  const [open, setOpen] = useState(!quiet)
  const [taps, setTaps] = useState(0)
  useEffect(() => {
    if (quiet && taps === 0) return
    setOpen(true)
    const t = window.setTimeout(() => setOpen(false), WORDS_MS)
    return () => window.clearTimeout(t)
  }, [news, taps, quiet])
  const attrs = Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [`data-${k}`, v]))
  return (
    <div
      data-testid={testId}
      data-open={open}
      {...attrs}
      onClick={() => setTaps((n) => n + 1)}
      className={`pointer-events-auto absolute inset-x-0 mx-auto flex w-fit max-w-[46%] items-center gap-2 rounded-full py-0.5 pl-0.5 pr-3 text-white backdrop-blur-sm ${tint}`}
      style={{ top: 'calc(max(env(safe-area-inset-top), 0.75rem) + 2.2rem)' }}
    >
      {arrow !== null && (
        <svg viewBox="0 0 40 40" className="h-6 w-6 shrink-0" style={{ transform: `rotate(${arrow}deg)`, transition: 'transform 0.25s linear' }} aria-hidden>
          <circle cx="20" cy="20" r="19" fill="rgba(255,255,255,0.14)" />
          <path d="M20 5 L30 27 L20 22 L10 27 Z" fill={fill} stroke="#1f2937" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      )}
      {open ? (
        <div className="min-w-0 pl-1 leading-tight">
          <p className="truncate text-xs font-bold">{title}</p>
          {lines.map((l) => l && <p key={l} className="truncate text-[10px] opacity-90">{l}</p>)}
          {extra}
        </div>
      ) : (
        <>
          <p className="font-mono text-xs font-bold">{short}</p>
          {extra}
          <div className="sr-only">
            <p>{title}</p>
            {lines.map((l) => l && <p key={l}>{l}</p>)}
          </div>
        </>
      )}
    </div>
  )
}
