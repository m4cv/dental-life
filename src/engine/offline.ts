// A full copy of the game on the phone, for places where the site can only be reached now and then: after one complete visit it opens
// without the internet. This page downloads the copy (steadily, see download.ts); public/sw.js opens the game from it.
import { create } from 'zustand'
import { fetchSteady, getModel } from './download'

interface List {
  version: string
  files: { path: string; size: number; hash: string }[]
}
/** `off`: this browser cannot. `ready`: it opens without the internet now. `update`: a newer version lies ready for the next opening. */
export const useOffline = create<{ state: 'off' | 'saving' | 'ready' | 'update'; part: number; /** It was finished just now, in this visit. */ fresh: boolean }>()(() => ({ state: 'off', part: 0, fresh: false }))

const STATE = 'dental-life-state'
const APP = 'dental-life-app-'
const MODELS_KEPT = 'dental-life-models'
const ROOT = new URL('./', window.location.href.split(/[?#]/)[0])
const at = (path: string) => new URL(path, ROOT).href
const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml',
  woff2: 'font/woff2', webmanifest: 'application/manifest+json', bin: 'application/octet-stream',
}

const QUERY = new URLSearchParams(window.location.search)
/** Not in the browser tests (they change the network under the page), unless they ask for it. */
const ON = !import.meta.env.DEV && 'serviceWorker' in navigator && 'caches' in window && (!navigator.webdriver || QUERY.has('offline'))

const current = async () => (await (await caches.open(STATE)).match(at('current')))?.text() ?? null
const digest = async (data: Uint8Array<ArrayBuffer>) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (b) => b.toString(16).padStart(2, '0')).join('')

/** The list of the newest version, or null when the site cannot be reached. */
async function newest(ms: number): Promise<List | null> {
  const stop = new AbortController()
  const t = window.setTimeout(() => stop.abort(), ms)
  try {
    const res = await fetch(at('offline.json'), { cache: 'no-store', signal: stop.signal })
    return res.ok ? ((await res.json()) as List) : null
  } catch {
    return null
  } finally {
    window.clearTimeout(t)
  }
}

async function save(list: List): Promise<void> {
  const into = await caches.open(APP + list.version)
  const all = list.files.reduce((n, f) => n + f.size, 0)
  let done = 0
  const tell = (more: number) => {
    const part = Math.min(0.99, (done + more) / all)
    if (Math.floor(part * 100) !== Math.floor(useOffline.getState().part * 100)) useOffline.setState({ part })
  }
  for (const f of list.files) {
    const url = at(f.path)
    if (!(await into.match(url))) {
      const good = async (d: Uint8Array<ArrayBuffer>) => d.length === f.size && (await digest(d)) === f.hash
      // what the page has loaded already is there (the models); names with a hash never change, the others are asked for anew
      const named = f.path.startsWith('assets/')
      const had = named ? await caches.match(url) : undefined
      let data = had ? new Uint8Array(await had.arrayBuffer()) : null
      if (!data || !(await good(data))) data = await fetchSteady(named ? url : `${url}?v=${list.version}`, tell)
      // an old file from somewhere on the way: this copy would be broken
      if (!(await good(data))) throw new Error(`not the right ${f.path}`)
      await into.put(url, new Response(data, { headers: { 'content-type': TYPES[f.path.split('.').pop() as string] ?? 'application/octet-stream' } }))
    }
    done += f.size
    tell(0)
  }
  // complete: from now on the game opens from this copy
  await (await caches.open(STATE)).put(at('current'), new Response(list.version))
}

let begun = false
/** Keeps the copy up to date, quietly, after the game itself has loaded. */
export async function keepOffline(): Promise<void> {
  if (!ON || begun) return
  begun = true
  try {
    // never waited for here: where the site is blocked, asking for a newer sw.js can hang for minutes
    const worker = navigator.serviceWorker.register(at('sw.js'), { scope: ROOT.href })
    worker.catch(() => undefined)
    const had = await current()
    useOffline.setState(had ? { state: 'ready', part: 1 } : { state: 'saving', part: 0 })
    // the models first: she waits for those
    await Promise.all([getModel('player'), getModel('people'), getModel('walkers')])
    for (let i = 0; i < 40; i++) {
      const list = await newest(20000)
      if (list) {
        try {
          if (list.version !== had) await save(list)
          // without its worker the copy opens nothing
          if (!navigator.serviceWorker.controller) await worker.then(() => navigator.serviceWorker.ready)
          // older copies go; the one this page was opened from stays until the next visit, it may still need a piece of it
          for (const k of await caches.keys()) if ((k.startsWith(APP) && k !== APP + list.version && k !== APP + had) || k === MODELS_KEPT) await caches.delete(k)
          useOffline.setState({ state: had && list.version !== had ? 'update' : 'ready', part: 1, fresh: list.version !== had })
          // asks the browser not to clear it away; it may say no
          void navigator.storage?.persist?.().catch(() => false)
          return
        } catch (e) {
          if (e instanceof DOMException && e.name === 'QuotaExceededError') break
        }
      } else if (had) return
      await new Promise((r) => window.setTimeout(r, 15000))
    }
    if (!had) useOffline.setState({ state: 'off' })
  } catch {
    // a private window, or no room: the game plays as before, with the internet
    useOffline.setState({ state: 'off' })
  }
}

/** After a crash: if the site can be reached, the next opening takes everything from there, in case the copy is at fault. */
export async function openAnew(): Promise<void> {
  try {
    if (ON && (await newest(4000))) for (const k of await caches.keys()) if (k.startsWith('dental-life-')) await caches.delete(k)
  } catch {
    // then with the copy as it is
  }
  window.location.reload()
}

// for the test scripts
;(window as unknown as { __offline?: unknown }).__offline = useOffline
