// Opens the game from the copy that src/engine/offline.ts has laid down on this phone, without asking the internet first (where the
// site cannot be reached, asking would hang for a minute). No complete copy: everything goes to the internet as usual.
const STATE = 'dental-life-state'
const APP = 'dental-life-app-'
const ROOT = new URL('./', self.location.href)

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

async function copy() {
  const mark = await (await caches.open(STATE)).match(new URL('current', ROOT).href)
  return mark ? caches.open(APP + (await mark.text())) : null
}

self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return
  const path = url.pathname.slice(ROOT.pathname.length)
  if (request.mode === 'navigate') {
    // ?fresh asks the internet
    if ((path !== '' && path !== 'index.html') || url.searchParams.has('fresh')) return
    e.respondWith(
      (async () => {
        const had = await copy().then((c) => c && c.match(new URL('index.html', ROOT).href)).catch(() => null)
        return had || fetch(request)
      })(),
    )
    return
  }
  // the rest of a broken download, the list and the page itself are the business of offline.ts
  if (request.headers.has('range') || path === 'offline.json' || path === 'index.html' || path === 'sw.js') return
  e.respondWith(caches.match(ROOT.href + path).catch(() => null).then((had) => had || fetch(request)))
})
