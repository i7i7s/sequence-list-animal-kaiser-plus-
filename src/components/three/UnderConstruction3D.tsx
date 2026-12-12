import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useReducedMotionPref } from '@/lib/three/fxBus'

interface Props {
  badge: string
  caption: string
}

function createSignFaceTexture(badge: string, caption: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 420
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#facc15'
  ctx.fillRect(0, 0, 512, 420)

  // Pita hitam-kuning atas dan bawah
  const drawTape = (y: number, h: number) => {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, y, 512, h)
    ctx.clip()
    ctx.fillStyle = '#facc15'
    ctx.fillRect(0, y, 512, h)
    ctx.fillStyle = '#161412'
    for (let x = -80; x < 600; x += 48) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 24, y)
      ctx.lineTo(x + 24 - h, y + h)
      ctx.lineTo(x - h, y + h)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  drawTape(0, 48)
  drawTape(372, 48)

  ctx.strokeStyle = '#161412'
  ctx.lineWidth = 10
  ctx.strokeRect(5, 5, 502, 410)
  ctx.beginPath()
  ctx.moveTo(0, 48)
  ctx.lineTo(512, 48)
  ctx.moveTo(0, 372)
  ctx.lineTo(512, 372)
  ctx.stroke()

  ctx.fillStyle = '#161412'
  ctx.font = '900 186px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(badge, 256, 195)

  ctx.font = '900 34px ui-sans-serif, system-ui, sans-serif'
  ctx.fillText(caption, 256, 316)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Papan tanda konstruksi 3D Three.js yang tergantung pada kabel baja dan berayun halus. */
export function UnderConstruction3D({ badge, caption }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionPref()
  const [webglFailed, setWebglFailed] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'default' })
    } catch {
      setWebglFailed(true)
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    host.innerHTML = ''
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30)
    camera.position.set(0, 0.1, 6.4)

    scene.add(new THREE.AmbientLight(0xffffff, 1.35))
    const key = new THREE.DirectionalLight(0xfffbeb, 1.8)
    key.position.set(3, 4, 5)
    scene.add(key)

    const pivot = new THREE.Group()
    pivot.position.set(0, 1.85, 0)
    scene.add(pivot)

    // Pin gantung di atas
    const pinGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.22, 16)
    pinGeo.rotateX(Math.PI / 2)
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x161412, metalness: 0.8, roughness: 0.25 })
    const pin = new THREE.Mesh(pinGeo, metalMat)
    pivot.add(pin)

    // Dua kabel baja penggantung
    const cableGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.55, 8)
    const leftCable = new THREE.Mesh(cableGeo, metalMat)
    leftCable.position.set(-0.62, -0.64, 0)
    leftCable.rotation.z = -0.68
    pivot.add(leftCable)

    const rightCable = new THREE.Mesh(cableGeo, metalMat)
    rightCable.position.set(0.62, -0.64, 0)
    rightCable.rotation.z = 0.68
    pivot.add(rightCable)

    // Badan papan 3D tebal
    const faceTex = createSignFaceTexture(badge, caption)
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.35, metalness: 0.15 })
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x161412, metalness: 0.6, roughness: 0.35 })
    const boardGeo = new THREE.BoxGeometry(2.75, 2.25, 0.16)
    const board = new THREE.Mesh(boardGeo, [sideMat, sideMat, sideMat, sideMat, faceMat, faceMat])
    board.position.set(0, -2.25, 0)
    pivot.add(board)

    const resize = () => {
      const w = host.clientWidth || 260
      const h = host.clientHeight || 260
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    if (reduced) {
      pivot.rotation.set(0.04, -0.18, 0.04)
      renderer.render(scene, camera)
      return () => {
        ro.disconnect()
        pinGeo.dispose()
        cableGeo.dispose()
        boardGeo.dispose()
        faceTex.dispose()
        faceMat.dispose()
        sideMat.dispose()
        metalMat.dispose()
        renderer.dispose()
      }
    }

    let raf = 0
    const clock = new THREE.Clock()
    let t = 0
    const animate = () => {
      raf = requestAnimationFrame(animate)
      if (document.hidden) return
      t += Math.min(clock.getDelta(), 0.05)
      const intro = Math.min(t / 0.7, 1)
      const ease = 1 - Math.pow(1 - intro, 3)
      pivot.position.y = 1.85 + (1 - ease) * 1.4
      pivot.rotation.z = Math.sin(t * 1.8) * 0.095
      pivot.rotation.y = Math.sin(t * 1.05) * 0.24
      pivot.rotation.x = Math.cos(t * 1.4) * 0.05
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      pinGeo.dispose()
      cableGeo.dispose()
      boardGeo.dispose()
      faceTex.dispose()
      faceMat.dispose()
      sideMat.dispose()
      metalMat.dispose()
      renderer.dispose()
    }
  }, [badge, caption, reduced])

  if (webglFailed) {
    return (
      <div className="flex justify-center" aria-hidden>
        <div className="w-48 overflow-hidden rounded-xl border-4 border-ink bg-arena text-center shadow-[5px_5px_0_#161412] md:w-56">
          <div className="caution-tape h-4 border-b-2 border-ink" />
          <div className="px-4 pb-4 pt-3">
            <div className="font-mono text-7xl font-black leading-none md:text-8xl">{badge}</div>
            <div className="mt-2 text-sm font-black tracking-wide">{caption}</div>
          </div>
          <div className="caution-tape h-4 border-t-2 border-ink" />
        </div>
      </div>
    )
  }

  return <div ref={hostRef} aria-hidden className="mx-auto h-64 w-64 md:h-72 md:w-72" />
}
