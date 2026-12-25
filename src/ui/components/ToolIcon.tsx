import { useEffect, useState } from 'react'
import { AmbientLight, CylinderGeometry, DirectionalLight, DoubleSide, Mesh, MeshStandardMaterial, OrthographicCamera, Scene, WebGLRenderer } from 'three'
import { buildTool } from '@/clinic/toolModels'
import { softBox } from '@/home/sceneBuilder'
import type { ToolId } from '@/clinic/tools'

// Small pictures of the instruments, drawn once from their own 3D models and kept for the rest of the game.
const made = new Map<ToolId, string>()

/** Small things are drawn larger. */
const ZOOM: Partial<Record<ToolId, number>> = { gauze: 3, kFile: 1.7, apexLocator: 1.7, guttaPercha: 1.3, shade: 1.7, impression: 1.7, paper: 1.6, temporary: 1.3, probe: 1.2, etch: 0.9 }

function draw(id: ToolId): string {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
  const trash: { dispose: () => void }[] = []
  const scene = new Scene()
  scene.add(new AmbientLight('#ffffff', 2.4))
  const sun = new DirectionalLight('#ffffff', 5)
  sun.position.set(-3, 4, 6)
  const back = new DirectionalLight('#cfe4ff', 3)
  back.position.set(5, 1, 3)
  scene.add(sun, back)
  const tool = buildTool(id, (x) => {
    trash.push(x)
    return x
  })
  tool.traverse((o) => {
    const m = (o as unknown as { material?: { metalness?: number } }).material
    if (m && 'metalness' in m) m.metalness = 0.25
  })
  tool.rotation.set(0.35, 0.3, -0.72)
  scene.add(tool)
  const cam = new OrthographicCamera(-2.6, 2.6, 2.6, -2.6, 0.1, 40)
  cam.position.set(1.4, 1.5, 15)
  cam.zoom = ZOOM[id] ?? 1
  if (cam.zoom > 1.5) cam.position.set(id === 'gauze' ? 0.1 : 0.4, id === 'gauze' ? 0.3 : 0.7, 15)
  cam.updateProjectionMatrix()
  if (id === 'dam' || id === 'matrix') {
    const plate = new Mesh(id === 'dam' ? softBox(3.4, 3.4, 0.06, 0.02) : new CylinderGeometry(1.1, 1.1, 1.5, 28, 1, true, 0, 3.6), new MeshStandardMaterial({ color: id === 'dam' ? '#3d9da0' : '#dfe4e8', side: DoubleSide, roughness: 0.6 }))
    plate.position.set(1.4, 1.5, id === 'dam' ? -3 : 2)
    scene.add(plate)
    if (id === 'dam') {
      const hole = new Mesh(new CylinderGeometry(0.25, 0.25, 0.1, 20), new MeshStandardMaterial({ color: '#12333a' }))
      hole.rotation.x = Math.PI / 2
      hole.position.set(1.9, 1.9, -2.9)
      scene.add(hole)
    } else tool.visible = false
  }
  gl.render(scene, cam)
  const url = canvas.toDataURL()
  trash.forEach((t) => t.dispose())
  gl.dispose()
  gl.forceContextLoss()
  return url
}

export function ToolIcon({ id, className }: { id: ToolId; className?: string }) {
  const [url, setUrl] = useState(made.get(id))
  useEffect(() => {
    let u = made.get(id)
    if (!u) made.set(id, (u = draw(id)))
    setUrl(u)
  }, [id])
  return url ? <img src={url} alt="" className={className} draggable={false} /> : <span className={className} />
}
