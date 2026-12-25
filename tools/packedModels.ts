import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'

const FILES = { player: 'character/player.glb', people: 'npcs/people.glb', walkers: 'npcs/walkers.glb' }
const ID = 'virtual:models'

/**
 * The 3D models, packed (gzip) for the way to the phone: static hosts send .glb files as they are, 40 % larger. Their names carry a
 * hash of what is in them, so a phone can keep them for good. The plain files stay beside them as a second way.
 */
export function packedModels(): Plugin {
  let build = false
  return {
    name: 'packed-models',
    configResolved: (c) => void (build = c.command === 'build'),
    resolveId: (id) => (id === ID ? `\0${ID}` : null),
    load(id) {
      if (id !== `\0${ID}`) return null
      const lines = Object.entries(FILES).map(([key, path]) => {
        if (!build) return `${key}: { url: '/assets/${path}', plain: '/assets/${path}', size: 0 }`
        const source = gzipSync(readFileSync(`public/assets/${path}`), { level: 9 })
        const ref = this.emitFile({ type: 'asset', name: `${key}.bin`, source })
        return `${key}: { url: import.meta.ROLLUP_FILE_URL_${ref}, plain: './assets/${path}', size: ${source.length} }`
      })
      return `export const MODELS = { ${lines.join(', ')} }`
    },
  }
}
