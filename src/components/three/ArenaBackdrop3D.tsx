import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { TrackerState } from '@/lib/predictor'
import { useReducedMotionPref } from '@/lib/three/fxBus'

interface Props {
  mode: TrackerState['kind']
  /** Warna aksen hex saat terkunci (misalnya warna kartu incaran/terbaik). */
  accentColor?: string
}

/**
 * Latar 3D Three.js halus di belakang papan skor kuning.
 * Bereaksi terhadap status pelacakan: tenang saat mulai, cincin radar memindai saat mengerucut,
 * halo berputar saat terkunci, dan prisma merah miring saat urutan tidak cocok.
 */
export function ArenaBackdrop3D({ mode, accentColor = '#161412' }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionPref()
  const modeRef = useRef(mode)
  modeRef.current = mode
  const accentRef = useRef(accentColor)
  accentRef.current = accentColor

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
    } catch {
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    host.innerHTML = ''
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40)
    camera.position.set(0, 0, 9.5)

    scene.add(new THREE.AmbientLight(0xffffff, 1.2))
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.4)
    dir.position.set(4, 5, 6)
    scene.add(dir)

    // Prisma heksagonal metalik halus yang mengapung di ruang 3D papan arena
    const COUNT = 14
    const prismGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 6)
    const prismMat = new THREE.MeshStandardMaterial({
      color: 0x161412,
      metalness: 0.4,
      roughness: 0.35,
      transparent: true,
      opacity: 0.1,
    })
    const prisms = new THREE.InstancedMesh(prismGeo, prismMat, COUNT)
    scene.add(prisms)

    const seeds = Array.from({ length: COUNT }, (_, i) => ({
      x: ((i / (COUNT - 1)) - 0.5) * 16 + (Math.random() - 0.5) * 1.4,
      y: (Math.random() - 0.5) * 4.2,
      z: -1.5 - Math.random() * 3.5,
      speed: 0.35 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      scale: 0.55 + Math.random() * 0.75,
    }))

    // Cincin radar 3D untuk status narrowing / locked
    const ringGeo = new THREE.TorusGeometry(2.3, 0.045, 10, 64)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x161412,
      transparent: true,
      opacity: 0.13,
      wireframe: false,
    })
    const radarRing = new THREE.Mesh(ringGeo, ringMat)
    radarRing.position.set(4.2, 0, -2.2)
    scene.add(radarRing)

    const ring2Geo = new THREE.TorusGeometry(1.5, 0.035, 10, 48)
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: 0x161412,
      transparent: true,
      opacity: 0.1,
    })
    const radarRing2 = new THREE.Mesh(ring2Geo, ring2Mat)
    radarRing2.position.set(-4.6, -0.3, -2.6)
    scene.add(radarRing2)

    const dummy = new THREE.Object3D()
    const colorTarget = new THREE.Color(0x161412)

    const resize = () => {
      const w = host.clientWidth || 360
      const h = host.clientHeight || 120
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    const updateFrame = (t: number) => {
      const m = modeRef.current
      const speedMult = m === 'narrowing' ? 2.1 : m === 'locked' ? 1.45 : m === 'mismatch' ? 2.8 : 0.75

      if (m === 'mismatch') {
        colorTarget.set('#b91c1c')
        prismMat.opacity = 0.16
        ringMat.opacity = 0.2
      } else if (m === 'locked') {
        colorTarget.set(accentRef.current)
        prismMat.opacity = 0.12
        ringMat.opacity = 0.17
      } else {
        colorTarget.set('#161412')
        prismMat.opacity = 0.085
        ringMat.opacity = m === 'narrowing' ? 0.15 : 0.08
      }
      prismMat.color.lerp(colorTarget, 0.08)
      ringMat.color.lerp(colorTarget, 0.08)
      ring2Mat.color.lerp(colorTarget, 0.08)

      for (let i = 0; i < COUNT; i++) {
        const s = seeds[i]
        const driftX = ((s.x + t * 0.28 * speedMult + 9) % 18) - 9
        const bobY = s.y + Math.sin(t * s.speed * speedMult + s.phase) * 0.45
        dummy.position.set(driftX, bobY, s.z)
        dummy.rotation.set(
          Math.PI / 2 + Math.sin(t * 0.6 * speedMult + s.phase) * 0.45,
          t * 0.55 * speedMult + s.phase,
          m === 'mismatch' ? Math.sin(t * 6 + i) * 0.5 : 0,
        )
        dummy.scale.setScalar(s.scale)
        dummy.updateMatrix()
        prisms.setMatrixAt(i, dummy.matrix)
      }
      prisms.instanceMatrix.needsUpdate = true

      radarRing.rotation.x = Math.sin(t * 0.5 * speedMult) * 0.65
      radarRing.rotation.y = t * 0.42 * speedMult
      const pulse = 1 + Math.sin(t * 1.8 * speedMult) * (m === 'narrowing' ? 0.12 : 0.05)
      radarRing.scale.setScalar(pulse)

      radarRing2.rotation.x = Math.cos(t * 0.4 * speedMult) * 0.55
      radarRing2.rotation.y = -t * 0.52 * speedMult
    }

    if (reduced) {
      updateFrame(1.2)
      renderer.render(scene, camera)
      return () => {
        ro.disconnect()
        prismGeo.dispose()
        prismMat.dispose()
        ringGeo.dispose()
        ringMat.dispose()
        ring2Geo.dispose()
        ring2Mat.dispose()
        renderer.dispose()
      }
    }

    let raf = 0
    const clock = new THREE.Clock()
    let elapsed = 0

    const animate = () => {
      raf = requestAnimationFrame(animate)
      if (document.hidden) return
      elapsed += Math.min(clock.getDelta(), 0.05)
      updateFrame(elapsed)
      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      prismGeo.dispose()
      prismMat.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      ring2Geo.dispose()
      ring2Mat.dispose()
      renderer.dispose()
    }
  }, [reduced])

  return <div ref={hostRef} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" />
}
