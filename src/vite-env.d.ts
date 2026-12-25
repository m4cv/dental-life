/// <reference types="vite/client" />

/** tools/packedModels.ts */
declare module 'virtual:models' {
  export const MODELS: Record<'player' | 'people' | 'walkers', { url: string; plain: string; /** Bytes on the way; 0 = unknown. */ size: number }>
}
