import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { subscribeFx, useReducedMotionPref, type ArcadeFxEvent } from '@/lib/three/fxBus'

interface Particle {
  mesh: THREE.Mesh
  vel: THREE.Vector3
  spin: THREE.Vector3
  gravity: number
  age: number
  maxAge: number
  mode: 'coin' | 'shard' | 'ring'
  initialScale: number
}

/**
 * Lapisan efek 3D Three.js global bernuansa Emas Kaisar & Velvet Crimson.
 * Tidak menjalankan loop animasi saat diam (0 beban GPU) dan aktif seketika saat ada interaksi.
 */
export function ArcadeFxOverlay3D() {
  const hostRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionPref()

  useEffect(() => {
    const host = hostRef.current
    if (!host || reduced) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'default' })
    } catch {
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    host.innerHTML = ''
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 40)
    camera.position.set(0, 0, 10)

    scene.add(new THREE.AmbientLight(0xfff5f5, 1.35))
    const key = new THREE.DirectionalLight(0xfff3d1, 2.0)
    key.position.set(3, 6, 8)
    scene.add(key)

    const goldRim = new THREE.PointLight(0xf59e0b, 10, 22)
    goldRim.position.set(-4, 2, 5)
    scene.add(goldRim)

    const crimsonRim = new THREE.PointLight(0xe11d48, 8.5, 20)
    crimsonRim.position.set(4, -2, 5)
    scene.add(crimsonRim)

    const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20)
    coinGeo.rotateX(Math.PI / 2)
    const shardGeo = new THREE.OctahedronGeometry(0.18, 0)
    const ringGeo = new THREE.TorusGeometry(0.8, 0.055, 12, 56)

    const active: Particle[] = []
    let raf = 0
    let lastTime = 0

    const resize = () => {
      const w = window.innerWidth || 360
      const h = window.innerHeight || 640
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    window.addEventListener('resize', resize)

    const addParticle = (p: Particle) => {
      scene.add(p.mesh)
      active.push(p)
      if (!raf) {
        lastTime = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    const spawn = (event: ArcadeFxEvent) => {
      if (document.hidden) return

      if (event.type === 'coin') {
        const tint = event.color ?? '#f59e0b'
        const count = 6
        for (let i = 0; i < count; i++) {
          const mat = new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0xf59e0b : new THREE.Color(tint),
            emissive: 0xd97706,
            emissiveIntensity: 0.36,
            metalness: 0.85,
            roughness: 0.2,
            transparent: true,
            opacity: 1,
          })
          const mesh = new THREE.Mesh(coinGeo, mat)
          const spread = (i - (count - 1) / 2) * 0.72
          mesh.position.set(spread * 0.8, -3.1, (Math.random() - 0.5) * 1.4)
          addParticle({
            mesh,
            vel: new THREE.Vector3(spread * 1.2 + (Math.random() - 0.5) * 0.9, 5.2 + Math.random() * 2.1, (Math.random() - 0.5) * 1.2),
            spin: new THREE.Vector3(5.5 + Math.random() * 4, 8.5 + Math.random() * 5, (Math.random() - 0.5) * 3.5),
            gravity: 9.2,
            age: 0,
            maxAge: 1.15 + Math.random() * 0.3,
            mode: 'coin',
            initialScale: 0.78 + Math.random() * 0.24,
          })
        }
      } else if (event.type === 'lock') {
        const accent = new THREE.Color(event.color)
        for (let r = 0; r < 2; r++) {
          const mat = new THREE.MeshBasicMaterial({
            color: r === 0 ? 0xf59e0b : accent,
            transparent: true,
            opacity: 0.9,
          })
          const mesh = new THREE.Mesh(ringGeo, mat)
          mesh.position.set(0, 0.2, 0.4 - r * 0.4)
          addParticle({
            mesh,
            vel: new THREE.Vector3(0, 0, 0.3),
            spin: new THREE.Vector3(0.3, r === 0 ? 0.9 : -0.9, 1.0),
            gravity: 0,
            age: r * -0.14,
            maxAge: 1.35,
            mode: 'ring',
            initialScale: 0.45,
          })
        }
        for (let i = 0; i < 28; i++) {
          const angle = (i / 28) * Math.PI * 2 + Math.random() * 0.25
          const speed = 3.2 + Math.random() * 4.5
          const mat = new THREE.MeshStandardMaterial({
            color: i % 3 === 0 ? 0xf59e0b : i % 3 === 1 ? accent : 0xfff3d1,
            emissive: accent,
            emissiveIntensity: 0.36,
            metalness: 0.85,
            roughness: 0.2,
            transparent: true,
            opacity: 1,
          })
          const mesh = new THREE.Mesh(shardGeo, mat)
          mesh.position.set(0, 0.2, 0.2)
          addParticle({
            mesh,
            vel: new THREE.Vector3(Math.cos(angle) * speed * 0.72, Math.sin(angle) * speed * 0.72 + 1.4, (Math.random() - 0.5) * 2.2),
            spin: new THREE.Vector3((Math.random() - 0.5) * 7.5, (Math.random() - 0.5) * 7.5, (Math.random() - 0.5) * 7.5),
            gravity: 4.8,
            age: 0,
            maxAge: 1.35 + Math.random() * 0.45,
            mode: 'shard',
            initialScale: 0.65 + Math.random() * 0.65,
          })
        }
      } else if (event.type === 'refill') {
        for (let i = 0; i < 16; i++) {
          const mat = new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0xf59e0b : 0xe11d48,
            emissive: 0xd97706,
            emissiveIntensity: 0.32,
            metalness: 0.8,
            roughness: 0.25,
            transparent: true,
            opacity: 1,
          })
          const mesh = new THREE.Mesh(coinGeo, mat)
          mesh.position.set(-5.2 + i * 0.68, 3.2, (Math.random() - 0.5) * 1.2)
          addParticle({
            mesh,
            vel: new THREE.Vector3(2.2, -3.2 - Math.random() * 1.8, 0),
            spin: new THREE.Vector3(6, 10, 4),
            gravity: 6.5,
            age: -i * 0.025,
            maxAge: 0.95,
            mode: 'coin',
            initialScale: 0.6,
          })
        }
      } else if (event.type === 'pick') {
        const mat = new THREE.MeshBasicMaterial({
          color: event.color ? new THREE.Color(event.color) : 0xf59e0b,
          transparent: true,
          opacity: 0.72,
        })
        const mesh = new THREE.Mesh(ringGeo, mat)
        mesh.position.set(0, -0.3, 0)
        addParticle({
          mesh,
          vel: new THREE.Vector3(0, 0.6, 0),
          spin: new THREE.Vector3(0.2, 1.4, 0.8),
          gravity: 0,
          age: 0,
          maxAge: 0.42,
          mode: 'ring',
          initialScale: 0.35,
        })
      } else if (event.type === 'mismatch') {
        for (let i = 0; i < 20; i++) {
          const mat = new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0xe11d48 : 0x361317,
            emissive: 0x991b1b,
            emissiveIntensity: 0.3,
            metalness: 0.5,
            roughness: 0.35,
            transparent: true,
            opacity: 1,
          })
          const mesh = new THREE.Mesh(shardGeo, mat)
          mesh.position.set((Math.random() - 0.5) * 4.5, 1.8 + Math.random() * 1.5, (Math.random() - 0.5) * 1.2)
          addParticle({
            mesh,
            vel: new THREE.Vector3((Math.random() - 0.5) * 4.2, -1.5 - Math.random() * 2.5, (Math.random() - 0.5) * 2),
            spin: new THREE.Vector3(10 * (Math.random() - 0.5), 10 * (Math.random() - 0.5), 10 * (Math.random() - 0.5)),
            gravity: 11,
            age: 0,
            maxAge: 0.95 + Math.random() * 0.25,
            mode: 'shard',
            initialScale: 0.9 + Math.random() * 0.5,
          })
        }
      } else if (event.type === 'page') {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xf87171,
          transparent: true,
          opacity: 0.52,
        })
        const mesh = new THREE.Mesh(ringGeo, mat)
        mesh.position.set(0, 0.8, 0)
        addParticle({
          mesh,
          vel: new THREE.Vector3(0, -0.4, 0),
          spin: new THREE.Vector3(0.9, 0.4, 0.6),
          gravity: 0,
          age: 0,
          maxAge: 0.36,
          mode: 'ring',
          initialScale: 0.65,
        })
      }
    }

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      for (let i = active.length - 1; i >= 0; i--) {
        const p = active[i]
        p.age += dt
        if (p.age < 0) {
          p.mesh.visible = false
          continue
        }
        p.mesh.visible = true
        const t = p.age / p.maxAge
        if (t >= 1) {
          scene.remove(p.mesh)
          ;(p.mesh.material as THREE.Material).dispose()
          active.splice(i, 1)
          continue
        }
        p.vel.y -= p.gravity * dt
        p.mesh.position.addScaledVector(p.vel, dt)
        p.mesh.rotation.x += p.spin.x * dt
        p.mesh.rotation.y += p.spin.y * dt
        p.mesh.rotation.z += p.spin.z * dt

        const mat = p.mesh.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial
        if (p.mode === 'ring') {
          const ease = 1 - Math.pow(1 - t, 3)
          p.mesh.scale.setScalar(p.initialScale + ease * 4.8)
          mat.opacity = (1 - t) * 0.85
        } else {
          p.mesh.scale.setScalar(p.initialScale * (1 - t * 0.35))
          mat.opacity = t > 0.65 ? (1 - t) / 0.35 : 1
        }
      }

      renderer.render(scene, camera)

      if (active.length > 0) {
        raf = requestAnimationFrame(tick)
      } else {
        raf = 0
        renderer.clear()
      }
    }

    const unsub = subscribeFx(spawn)

    return () => {
      unsub()
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      active.forEach((p) => {
        scene.remove(p.mesh)
        ;(p.mesh.material as THREE.Material).dispose()
      })
      coinGeo.dispose()
      shardGeo.dispose()
      ringGeo.dispose()
      renderer.dispose()
    }
  }, [reduced])

  if (reduced) return null
  return <div ref={hostRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40" />
}
