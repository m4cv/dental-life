import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** Second ways that a phone with a full copy never takes: the unpacked models, and fonts for browsers of long ago. */
const SKIP = /\.(glb|woff)$|\.gitkeep$|^(offline\.json|sw\.js)$/

/** After the build: offline.json, the list of all files a phone needs to play without the internet (see src/engine/offline.ts). */
export function offlineCopy(): Plugin {
  let out = 'dist'
  return {
    name: 'offline-copy',
    apply: 'build',
    enforce: 'post',
    configResolved: (c) => void (out = c.build.outDir),
    closeBundle() {
      const files: { path: string; size: number; hash: string }[] = []
      const walk = (dir: string) => {
        for (const f of readdirSync(join(out, dir)).sort()) {
          const path = dir ? `${dir}/${f}` : f
          if (statSync(join(out, path)).isDirectory()) walk(path)
          else if (!SKIP.test(path)) {
            const data = readFileSync(join(out, path))
            files.push({ path, size: data.length, hash: createHash('sha256').update(data).digest('hex') })
          }
        }
      }
      walk('')
      const version = createHash('sha256').update(files.map((f) => f.path + f.hash).join()).digest('hex').slice(0, 12)
      writeFileSync(join(out, 'offline.json'), JSON.stringify({ version, files }))
    },
  }
}
