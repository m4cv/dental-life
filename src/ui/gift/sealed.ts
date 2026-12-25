import { useEffect, useState } from 'react'
import { fetchSteady } from '@/engine/download'
import sealed from './sealed.bin?url'

const KEPT = 'dental-life-gift'

/** The key comes with the private link, after the #: browsers never send that part to a server. It is kept on this phone for the next visit. */
function readKey(): string | null {
  const given = /^#k=([\w-]{22})$/.exec(window.location.hash)?.[1]
  try {
    if (given) localStorage.setItem(KEPT, given)
    return given ?? localStorage.getItem(KEPT)
  } catch {
    return given ?? null
  }
}

async function unseal(key: string): Promise<string> {
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  const data = await fetchSteady(sealed)
  const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(0, 12) }, k, data.subarray(12))
  const url = URL.createObjectURL(new Blob([plain], { type: 'image/webp' }))
  // ready to be shown at once when the lid goes up
  const img = new Image()
  img.src = url
  await img.decode()
  return url
}

/**
 * The picture inside the gift is private and this repository is not, so it is stored encrypted (AES-GCM) and only whoever has
 * the private link sees it. 'none' = no key or a wrong one: the drawn student looks out of the box instead.
 */
export function useSealedPicture(): 'wait' | 'none' | { url: string } {
  const [key] = useState(readKey)
  const [state, setState] = useState<'wait' | 'none' | { url: string }>(key ? 'wait' : 'none')
  useEffect(() => {
    if (!key) return
    let gone = false
    let made: string | null = null
    unseal(key).then(
      (url) => {
        made = url
        if (gone) URL.revokeObjectURL(url)
        else setState({ url })
      },
      () => !gone && setState('none'),
    )
    return () => {
      gone = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [key])
  return state
}
