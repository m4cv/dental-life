// Checks of the 3D models themselves (plain Node, no three.js): the student's skeleton, weights and morphs, the campus people,
// and that every look and pose uniLayout.ts asks for exists.
import fs from 'node:fs'
import { UNI_PEOPLE } from '../src/university/uniLayout.ts'

let failures = 0
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
  if (!ok) failures += 1
}
function load(file) {
  const b = fs.readFileSync(new URL(`../public/assets/${file}`, import.meta.url))
  const n = b.readUInt32LE(12)
  const j = JSON.parse(b.subarray(20, 20 + n).toString())
  const bin = b.subarray(28 + n)
  const view = (i) => {
    const a = j.accessors[i]
    const v = j.bufferViews[a.bufferView]
    return { a, stride: v.byteStride, at: v.byteOffset, bin }
  }
  return { size: b.length, j, view }
}
const tris = (g, mesh) => mesh.primitives.reduce((n, p) => n + g.j.accessors[p.indices].count / 3, 0)

const p = load('character/player.glb')
const names = p.j.skins[0].joints.map((i) => p.j.nodes[i].name)
const need = ['hips', 'spine', 'chest', 'neck', 'head', ...['L', 'R'].flatMap((s) => ['eye', 'shoulder', 'upperArm', 'foreArm', 'hand', 'thumb1', 'thumb2', 'index1', 'index2', 'middle1', 'middle2', 'ring1', 'ring2', 'pinky1', 'pinky2', 'thigh', 'shin', 'foot'].map((b) => b + s))]
check('the student has every joint the animation moves', need.every((n) => names.includes(n)), need.filter((n) => !names.includes(n)).join())
check('no joint is turned in the rest pose (the animation counts on it)', p.j.skins[0].joints.every((i) => !p.j.nodes[i].rotation && !p.j.nodes[i].scale))
const world = (name) => {
  const parent = new Map()
  p.j.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parent.set(c, i)))
  let i = p.j.nodes.findIndex((n) => n.name === name)
  const t = [0, 0, 0]
  for (; i !== undefined; i = parent.get(i)) p.j.nodes[i].translation?.forEach((v, k) => (t[k] += v))
  return t
}
check('hips, knees and ankles stand where the walking maths puts them (0.85, 0.45, 0.08 m)', [['thighL', 0.85], ['shinL', 0.45], ['footL', 0.08], ['thighR', 0.85]].every(([n, y]) => Math.abs(world(n)[1] - y) < 0.003))
check('her left side is +x and the two sides mirror each other', world('handL')[0] > 0.15 && Math.abs(world('handL')[0] + world('handR')[0]) < 0.01)
const mesh = (n) => p.j.meshes.find((m) => m.name === n)
check('the parts are there: clothes, coat, bag, skin, eyes, mask, gloves', ['cloth', 'coat', 'pins', 'bag', 'strap', 'skin', 'eyes', 'mask', 'gloveL', 'gloveR'].every(mesh))
check('morphs: the face blinks, smiles and opens its mouth, the coat has its seated shape', mesh('skin').extras.targetNames.join() === 'blink,smile,open' && mesh('coat').extras.targetNames.join() === 'sit')
for (const m of p.j.meshes) {
  const w = p.view(m.primitives[0].attributes.WEIGHTS_0)
  let bad = 0
  for (let i = 0; i < w.a.count; i++) {
    const o = w.at + i * 4
    if (w.bin[o] + w.bin[o + 1] + w.bin[o + 2] + w.bin[o + 3] !== 255) bad++
  }
  check(`${m.name}: the joint weights of every point add up to one`, bad === 0, `${w.a.count} points`)
}
const pos = p.j.accessors[mesh('cloth').primitives[0].attributes.POSITION]
check('she stands on the floor and is between 1.6 and 1.7 m tall', Math.abs(pos.min[1]) < 0.012 && pos.max[1] > 1.6 && pos.max[1] < 1.7, `${pos.min[1].toFixed(3)} … ${pos.max[1].toFixed(3)}`)
const total = p.j.meshes.reduce((n, m) => n + tris(p, m), 0)
check('light enough for a phone: under 80,000 triangles and 2.6 MB', total < 80000 && p.size < 2.6e6, `${total} triangles, ${(p.size / 1e6).toFixed(2)} MB`)

const q = load('npcs/people.glb')
const wanted = [...new Set(UNI_PEOPLE.map((x) => `p${x.look}-${x.pose}`)), 'driver']
check('every person of the campus has a model for their look and pose, and so has the driver', wanted.every((n) => q.j.nodes.some((x) => x.name === n)), wanted.filter((n) => !q.j.nodes.some((x) => x.name === n)).join())
check('each person is one mesh of under 20,000 triangles; all of them under 4.8 MB', q.j.meshes.every((m) => m.primitives.length === 1 && tris(q, m) < 20000) && q.size < 4.8e6, `${(q.size / 1e6).toFixed(2)} MB`)

console.log(failures ? `\n${failures} model checks FAILED` : '\nAll model checks passed.')
process.exit(failures ? 1 : 0)
