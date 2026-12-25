// All sounds are made in code with the Web Audio API: no files, no licences, nothing to download. A browser only lets a page make
// sound after a touch, so `unlock` is called from the buttons of the menu; before that (or without support) everything is silent.

type LoopId = 'air' | 'night' | 'room' | 'engine' | 'traffic' | 'water' | 'brush' | 'drill' | 'slow' | 'scaler' | 'suction'
export type Shot = 'click' | 'good' | 'bad' | 'coin' | 'door' | 'step' | 'stepIn' | 'paper' | 'bite' | 'sip' | 'cloth' | 'beep' | 'message' | 'horn' | 'bird' | 'night'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null
let volume = 0.7
interface Loop {
  gain: GainNode
  /** Sets the pitch (engine, drills). */
  tune?: (hz: number) => void
}
const loops = new Map<LoopId, Loop>()

function setup(): boolean {
  if (ctx) return true
  try {
    ctx = new AudioContext({ latencyHint: 'interactive' })
  } catch {
    return false
  }
  master = ctx.createGain()
  master.gain.value = volume
  const soft = ctx.createDynamicsCompressor()
  master.connect(soft).connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return true
}

/** Call from a tap. */
export function unlock(): void {
  if (setup() && ctx?.state === 'suspended') void ctx.resume()
}
export function setVolume(v: number): void {
  volume = v
  if (ctx && master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05)
}
/** The phone shows something else: silence, and back. */
export function pauseSound(on: boolean): void {
  if (!ctx) return
  if (on) void ctx.suspend()
  else void ctx.resume()
}

const filter = (c: AudioContext, type: BiquadFilterType, f: number, q = 0.7) => {
  const b = c.createBiquadFilter()
  b.type = type
  b.frequency.value = f
  b.Q.value = q
  return b
}

function makeLoop(id: LoopId): Loop | null {
  if (!ctx || !master || !noise) return null
  const c = ctx
  const gain = c.createGain()
  gain.gain.value = 0
  gain.connect(master)
  const hiss = (...chain: AudioNode[]) => {
    const s = c.createBufferSource()
    s.buffer = noise
    s.loop = true
    let last: AudioNode = s
    for (const n of chain) last = last.connect(n)
    last.connect(gain)
    s.start()
  }
  const tone = (type: OscillatorType, hz: number, level: number, ...chain: AudioNode[]) => {
    const o = c.createOscillator()
    o.type = type
    o.frequency.value = hz
    const g = c.createGain()
    g.gain.value = level
    let last: AudioNode = o.connect(g)
    for (const n of chain) last = last.connect(n)
    last.connect(gain)
    o.start()
    return o
  }
  const wobble = (hz: number, depth: number) => {
    const g = c.createGain()
    g.gain.value = 1 - depth
    const o = c.createOscillator()
    o.frequency.value = hz
    const k = c.createGain()
    k.gain.value = depth
    o.connect(k).connect(g.gain)
    o.start()
    return g
  }
  switch (id) {
    case 'air':
      hiss(filter(c, 'lowpass', 420), wobble(0.13, 0.35))
      return { gain }
    case 'room':
      hiss(filter(c, 'lowpass', 170))
      tone('sine', 100, 0.12)
      return { gain }
    case 'night':
      tone('sine', 4300, 0.5, wobble(17, 0.5), wobble(0.7, 0.45))
      tone('sine', 4720, 0.35, wobble(21, 0.5), wobble(0.43, 0.5))
      return { gain }
    case 'engine': {
      const low = filter(c, 'lowpass', 420)
      const a = tone('sawtooth', 42, 0.55, low)
      const b = tone('square', 21, 0.3, low)
      return { gain, tune: (hz) => { a.frequency.setTargetAtTime(hz, c.currentTime, 0.08); b.frequency.setTargetAtTime(hz / 2, c.currentTime, 0.08); low.frequency.setTargetAtTime(260 + hz * 5, c.currentTime, 0.1) } }
    }
    case 'traffic':
      hiss(filter(c, 'bandpass', 330, 0.6))
      tone('sawtooth', 58, 0.12, filter(c, 'lowpass', 240))
      return { gain }
    case 'water':
      hiss(filter(c, 'bandpass', 2600, 0.5), wobble(7, 0.15))
      return { gain }
    case 'brush':
      hiss(filter(c, 'bandpass', 3800, 1.2), wobble(4.2, 0.7))
      return { gain }
    case 'suction':
      hiss(filter(c, 'bandpass', 900, 0.8))
      return { gain }
    default: {
      const base = id === 'drill' ? 2900 : id === 'slow' ? 340 : 5200
      const a = tone(id === 'slow' ? 'sawtooth' : 'triangle', base, 0.4)
      tone('sine', base * 1.51, 0.12)
      hiss(filter(c, 'highpass', id === 'slow' ? 1200 : 4000))
      return { gain, tune: (hz) => a.frequency.setTargetAtTime(base * hz, c.currentTime, 0.05) }
    }
  }
}

/** Sets how loud a lasting sound is now (0 = silent); called every frame, so it can follow what happens. */
export function loop(id: LoopId, level: number, pitch?: number): void {
  if (!ctx || ctx.state !== 'running') return
  let l = loops.get(id)
  if (!l) {
    if (level <= 0) return
    const made = makeLoop(id)
    if (!made) return
    loops.set(id, (l = made))
  }
  l.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.12)
  if (pitch !== undefined) l.tune?.(pitch)
}
export function quiet(): void {
  for (const id of loops.keys()) loop(id, 0)
}

/** One short sound. */
export function play(id: Shot, level = 1): void {
  if (!ctx || !master || !noise || ctx.state !== 'running') return
  const c = ctx
  const t = c.currentTime
  const out = master
  const puff = (type: BiquadFilterType, f: number, len: number, g: number, at = 0, q = 0.8) => {
    const s = c.createBufferSource()
    s.buffer = noise
    const v = c.createGain()
    v.gain.setValueAtTime(0.0001, t + at)
    v.gain.exponentialRampToValueAtTime(g * level, t + at + len * 0.12)
    v.gain.exponentialRampToValueAtTime(0.0001, t + at + len)
    s.connect(filter(c, type, f, q)).connect(v).connect(out)
    s.start(t + at, Math.random() * 2)
    s.stop(t + at + len + 0.05)
  }
  const note = (hz: number, len: number, g: number, at = 0, type: OscillatorType = 'sine', to = hz) => {
    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(hz, t + at)
    if (to !== hz) o.frequency.exponentialRampToValueAtTime(to, t + at + len)
    const v = c.createGain()
    v.gain.setValueAtTime(0.0001, t + at)
    v.gain.exponentialRampToValueAtTime(g * level, t + at + 0.012)
    v.gain.exponentialRampToValueAtTime(0.0001, t + at + len)
    o.connect(v).connect(out)
    o.start(t + at)
    o.stop(t + at + len + 0.05)
  }
  switch (id) {
    case 'click':
      return note(620, 0.06, 0.12, 0, 'triangle', 480)
    case 'good':
      note(660, 0.16, 0.14)
      return note(990, 0.28, 0.14, 0.09)
    case 'bad':
      return note(230, 0.28, 0.16, 0, 'triangle', 170)
    case 'coin':
      note(1480, 0.1, 0.1)
      return note(1980, 0.3, 0.1, 0.07)
    case 'message':
      note(880, 0.12, 0.1)
      return note(1320, 0.2, 0.09, 0.1)
    case 'door':
      puff('lowpass', 260, 0.16, 0.5)
      return puff('bandpass', 900, 0.07, 0.2, 0.05, 3)
    case 'step':
      return puff('lowpass', 520 + Math.random() * 160, 0.09, 0.2)
    case 'stepIn':
      return puff('bandpass', 850 + Math.random() * 250, 0.07, 0.17, 0, 1.4)
    case 'paper':
      return puff('highpass', 2600, 0.18, 0.1)
    case 'cloth':
      return puff('bandpass', 1300, 0.4, 0.16)
    case 'bite':
      puff('bandpass', 2200, 0.06, 0.24, 0, 2)
      return puff('bandpass', 1500, 0.08, 0.16, 0.08, 2)
    case 'sip':
      return puff('bandpass', 2400, 0.35, 0.07, 0, 4)
    case 'beep':
      return note(1760, 0.09, 0.07, 0, 'square')
    case 'horn':
      note(392, 0.45, 0.1, 0, 'sawtooth')
      return note(494, 0.45, 0.09, 0, 'sawtooth')
    case 'bird': {
      const f = 2600 + Math.random() * 1400
      for (let i = 0; i < 2 + Math.random() * 3; i++) note(f, 0.09, 0.03, i * 0.13, 'sine', f * (1.15 + Math.random() * 0.3))
      return
    }
    case 'night':
      note(392, 1.6, 0.08)
      note(494, 1.7, 0.06, 0.25)
      return note(587, 2.2, 0.06, 0.5)
  }
}
