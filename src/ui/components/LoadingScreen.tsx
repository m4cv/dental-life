import { useDownloads } from '@/engine/download'

/** How far her model is, or that the connection is weak: a wait is easier when it says why. */
export function LoadingNote({ label = 'Loading world…' }: { label?: string }) {
  const part = useDownloads((s) => s.done.player)
  const broken = useDownloads((s) => s.broken)
  const loading = part !== undefined && part < 1
  return (
    <>
      <p className="text-base font-medium">{loading ? `Loading… ${Math.round(part * 100)}%` : label}</p>
      {broken && <p data-testid="weak-net" className="text-sm opacity-80">Weak connection. Still trying, please wait…</p>}
    </>
  )
}

export function LoadingScreen({ label }: { label?: string }) {
  return (
    <div
      className="menu-bg fixed inset-0 flex flex-col items-center justify-center gap-4 text-slate-800"
      role="status"
    >
      <div className="spinner" />
      <LoadingNote label={label} />
    </div>
  )
}
