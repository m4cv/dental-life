// Downloads for a weak connection (no three.js here, so the gift and the menu can start them early): a broken download goes on where
// it stopped, one that stands still is started again, and what has arrived is kept on the phone for the next visit.
import { create } from 'zustand'
import { MODELS } from 'virtual:models'

export type ModelKey = keyof typeof MODELS

/** How far each model is (0..1), and whether the connection is broken right now. */
export const useDownloads = create<{ done: Partial<Record<ModelKey, number>>; broken: boolean }>()(() => ({ done: {}, broken: false }))

const KEPT = 'dental-life-models'
/** No byte for this long: the connection is dead even if nobody says so. */
const STILL_MS = 12000
const wait = (ms: number) =>
  new Promise<void>((done) => {
    const go = () => {
      window.clearTimeout(t)
      window.removeEventListener('online', go)
      done()
    }
    const t = window.setTimeout(go, ms)
    // back on the net: at once
    window.addEventListener('online', go)
  })

/** The server answered, but not with the file. */
class Refused extends Error {}

/**
 * All the bytes of a file, however often the connection breaks: it tries until it has them. Only a server that refuses (no such file)
 * makes it give up.
 */
export async function fetchSteady(url: string, onBytes?: (got: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  let parts: Uint8Array[] = []
  let got = 0
  let refused = 0
  for (let attempt = 0; ; attempt++) {
    const stop = new AbortController()
    let watch = 0
    const alive = () => {
      window.clearTimeout(watch)
      watch = window.setTimeout(() => stop.abort(), STILL_MS)
    }
    try {
      alive()
      const res = await fetch(url, { signal: stop.signal, headers: got > 0 ? { Range: `bytes=${got}-` } : {} })
      if (!res.ok) throw new Refused(`HTTP ${res.status}`)
      const goesOn = res.status === 206 && Number(/bytes (\d+)-/.exec(res.headers.get('content-range') ?? '')?.[1]) === got
      if (got > 0 && !goesOn) {
        // it sends the file from its beginning again
        if (res.status === 206) throw new Error('wrong part')
        parts = []
        got = 0
      }
      const packed = !!res.headers.get('content-encoding')
      const total = packed ? 0 : got + Number(res.headers.get('content-length') ?? 0)
      const reader = (res.body as ReadableStream<Uint8Array>).getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        alive()
        parts.push(value)
        got += value.length
        onBytes?.(got)
        if (useDownloads.getState().broken) useDownloads.setState({ broken: false })
      }
      // some browsers end a broken download as if it were whole
      if (total > 0 && got < total) throw new Error('cut off')
      const all = new Uint8Array(got)
      let at = 0
      for (const p of parts) {
        all.set(p, at)
        at += p.length
      }
      return all
    } catch (e) {
      if (e instanceof Refused) {
        parts = []
        got = 0
        if (++refused >= 4) throw e
      }
      if (attempt > 0) useDownloads.setState({ broken: true })
      await wait(Math.min(5000, 400 * 2 ** Math.min(attempt, 5)))
    } finally {
      window.clearTimeout(watch)
    }
  }
}

async function unpack(data: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  if (data[0] !== 0x1f || data[1] !== 0x8b) return data.buffer
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

/** The phone's own store; not every browser window has one. */
async function kept(): Promise<Cache | null> {
  try {
    return await caches.open(KEPT)
  } catch {
    return null
  }
}

async function download(key: ModelKey): Promise<ArrayBuffer> {
  const { url, plain, size } = MODELS[key]
  const tell = (v: number) => useDownloads.setState((s) => ({ done: { ...s.done, [key]: v } }))
  tell(0)
  const store = import.meta.env.DEV ? null : await kept()
  try {
    // here or in the full copy of the game (offline.ts)
    const had = store && (await caches.match(new URL(url, window.location.href).href))
    if (had) {
      const model = await unpack(new Uint8Array(await had.arrayBuffer()))
      tell(1)
      return model
    }
  } catch {
    // unreadable: fetch it again
    await store?.delete(url).catch(() => false)
  }
  let model: ArrayBuffer
  try {
    const data = await fetchSteady(url, (got) => tell(size > 0 ? Math.min(0.99, got / size) : 0.5))
    model = await unpack(data)
    // keeping it must never hold up the game; older versions of it go
    void (async () => {
      try {
        if (!store) return
        const now = new Set(Object.values(MODELS).map((m) => new URL(m.url, window.location.href).href))
        for (const r of await store.keys()) if (!now.has(r.url)) await store.delete(r)
        await store.put(url, new Response(data))
      } catch {
        // no room: it is fetched next time
      }
    })()
  } catch {
    // the packed file is gone or cannot be read (an older page after an update): the plain one
    model = (await fetchSteady(plain)).buffer
  }
  tell(1)
  return model
}

const jobs = new Map<ModelKey, Promise<ArrayBuffer>>()
/** The bytes of a model (a .glb). One download per model, whoever asks first. */
export function getModel(key: ModelKey): Promise<ArrayBuffer> {
  let job = jobs.get(key)
  if (!job) {
    job = download(key)
    jobs.set(key, job)
  }
  return job
}
/** Starts them all, her own model first. */
export function startDownloads(): void {
  void getModel('player')
    .then(() => getModel('people'))
    .then(() => getModel('walkers'))
    .catch(() => undefined)
}

// for the test scripts
;(window as unknown as { __downloads?: unknown }).__downloads = useDownloads
