import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { rareCardArt, rareCardArtDirect, resolveCardArt } from '@/lib/art'
import { RARITY } from '@/lib/look'
import type { Card } from '@/lib/predictor'
import type { VersionId } from '@/lib/version'
import { createArcadeCardMesh, rarityAccentHex } from '@/lib/three/cardTexture'
import { useReducedMotionPref } from '@/lib/three/fxBus'

interface Props {
  version: VersionId
  card: Pick<Card, 'code' | 'name' | 'rarity'>
  /** Ganti nilai ini untuk memutar ulang animasi kemunculan kartu 3D (misalnya saat deck terkunci). */
  revealKey: string
  heightClass?: string
  compact?: boolean
}

interface Shard {
  pos: THREE.Vector3
  vel: THREE.Vector3
  rot: THREE.Euler
  spin: THREE.Vector3
  scale: number
  life: number
  maxLife: number
}

/** Panggung kartu 3D Three.js bernuansa Velvet Crimson & Royal Gold dengan putaran 360 derajat interaktif. */
export function CardReveal3D({ version, card, revealKey, heightClass = 'h-72 sm:h-80', compact = false }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionPref()
  const [webglFailed, setWebglFailed] = useState(false)

  const resolved = resolveCardArt({ code: card.code, name: card.name }, version)
  const proxyUrl = rareCardArt(version, card.code, card.rarity) ?? resolved.primary
  const directUrl = rareCardArtDirect(version, card.code, card.rarity) ?? resolved.fallback
  const rarityInfo = RARITY[card.rarity]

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

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    renderer.setPixelRatio(dpr)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    host.innerHTML = ''
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40)
    camera.position.set(0, 0.05, compact ? 5.65 : 5.35)

    // Pencahayaan Velvet Crimson & Emas Kaisar
    const accent = rarityAccentHex(card.rarity)
    scene.add(new THREE.AmbientLight(0xfff5f5, 1.32))

    const keyLight = new THREE.DirectionalLight(0xfff3d1, 1.95)
    keyLight.position.set(2.8, 3.6, 4.5)
    scene.add(keyLight)

    const crimsonRim = new THREE.PointLight(0xe11d48, 8.5, 15)
    crimsonRim.position.set(-2.8, 1.6, 2.2)
    scene.add(crimsonRim)

    const accentRim = new THREE.PointLight(accent, 8, 14)
    accentRim.position.set(2.4, 1.8, 2.4)
    scene.add(accentRim)

    const sheenLight = new THREE.PointLight(0xfff3d1, 6.5, 11)
    sheenLight.position.set(2.2, -1.2, 3.4)
    scene.add(sheenLight)

    const cardHandle = createArcadeCardMesh(card, proxyUrl)
    scene.add(cardHandle.group)

    // Cincin aura di belakang kartu
    const ringGeo = new THREE.TorusGeometry(1.72, 0.04, 16, 72)
    const ringMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.48,
      metalness: 0.75,
      roughness: 0.25,
      transparent: true,
      opacity: 0.8,
    })
    const auraRing = new THREE.Mesh(ringGeo, ringMat)
    auraRing.position.z = -0.65
    scene.add(auraRing)

    const outerRingGeo = new THREE.TorusGeometry(2.05, 0.018, 12, 72)
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.5,
    })
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat)
    outerRing.position.z = -0.95
    scene.add(outerRing)

    const SHARD_COUNT = 44
    const shardGeo = new THREE.OctahedronGeometry(0.08, 0)
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: accent,
      emissiveIntensity: 0.38,
      metalness: 0.85,
      roughness: 0.2,
    })
    const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT)
    scene.add(shardMesh)

    const shards: Shard[] = []
    const dummy = new THREE.Object3D()
    for (let i = 0; i < SHARD_COUNT; i++) {
      const angle = (i / SHARD_COUNT) * Math.PI * 2 + Math.random() * 0.4
      const speed = 1.1 + Math.random() * 1.9
      shards.push({
        pos: new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, -0.2),
        vel: new THREE.Vector3(Math.cos(angle) * speed, Math.sin(angle) * speed + 0.85, (Math.random() - 0.5) * 1.6),
        rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        spin: new THREE.Vector3((Math.random() - 0.5) * 5.5, (Math.random() - 0.5) * 5.5, (Math.random() - 0.5) * 5.5),
        scale: 0.5 + Math.random() * 0.75,
        life: 0,
        maxLife: 1.65 + Math.random() * 0.95,
      })
    }

    const resize = () => {
      const w = host.clientWidth || 300
      const h = host.clientHeight || 280
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    let dragging = false
    let lastX = 0
    let lastY = 0
    let dragRotY = 0
    let dragRotX = 0
    let hoverX = 0
    let hoverY = 0
    let targetRotY = 0
    let targetRotX = 0

    const onDown = (e: PointerEvent) => {
      dragging = true
      lastX = e.clientX
      lastY = e.clientY
      renderer.domElement.setPointerCapture?.(e.pointerId)
    }
    const onMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lastX
        const dy = e.clientY - lastY
        lastX = e.clientX
        lastY = e.clientY
        dragRotY += dx * 0.013
        dragRotX = THREE.MathUtils.clamp(dragRotX + dy * 0.008, -0.55, 0.55)
      } else {
        const rect = renderer.domElement.getBoundingClientRect()
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
        hoverX = nx * 0.34
        hoverY = ny * 0.2
      }
    }
    const onUp = () => {
      dragging = false
    }
    const onLeave = () => {
      dragging = false
      hoverX = 0
      hoverY = 0
    }

    const el = renderer.domElement
    el.style.touchAction = 'pan-y'
    el.style.cursor = 'grab'
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('pointerleave', onLeave)

    if (reduced) {
      shardMesh.visible = false
      cardHandle.group.rotation.set(0.04, -0.14, 0)
      renderer.render(scene, camera)
      return () => {
        ro.disconnect()
        el.removeEventListener('pointerdown', onDown)
        el.removeEventListener('pointermove', onMove)
        el.removeEventListener('pointerup', onUp)
        el.removeEventListener('pointercancel', onUp)
        el.removeEventListener('pointerleave', onLeave)
        cardHandle.dispose()
        ringGeo.dispose()
        ringMat.dispose()
        outerRingGeo.dispose()
        outerRingMat.dispose()
        shardGeo.dispose()
        shardMat.dispose()
        renderer.dispose()
      }
    }

    let raf = 0
    const clock = new THREE.Clock()
    let elapsed = 0

    const animate = () => {
      raf = requestAnimationFrame(animate)
      if (document.hidden) return
      const dt = Math.min(clock.getDelta(), 0.05)
      elapsed += dt

      const introT = Math.min(elapsed / 1.9, 1)
      const easeOut = 1 - Math.pow(1 - introT, 5)
      const introSpin = (1 - easeOut) * Math.PI * 2
      const introRise = (1 - easeOut) * -1.25
      const introScale = 0.68 + easeOut * 0.32

      if (!dragging) {
        dragRotY *= Math.exp(-2.8 * dt)
        dragRotX *= Math.exp(-2.8 * dt)
      }

      const idleRotY = Math.sin(elapsed * 0.78) * 0.2
      const idleRotX = Math.cos(elapsed * 0.62) * 0.055
      const desiredY = introSpin + idleRotY + dragRotY + hoverX
      const desiredX = idleRotX + dragRotX + hoverY

      const follow = 1 - Math.exp(-6.5 * dt)
      targetRotY = THREE.MathUtils.lerp(targetRotY, desiredY, follow)
      targetRotX = THREE.MathUtils.lerp(targetRotX, desiredX, follow)

      cardHandle.group.rotation.set(targetRotX, targetRotY, Math.sin(elapsed * 0.75) * 0.02)
      cardHandle.group.position.y = introRise + Math.sin(elapsed * 1.45) * 0.07
      cardHandle.group.scale.setScalar(introScale)

      const ringPulse = 0.97 + Math.sin(elapsed * 1.65) * 0.04
      auraRing.scale.setScalar(introT < 1 ? 0.45 + easeOut * 0.55 : ringPulse)
      auraRing.rotation.z = elapsed * 0.34
      auraRing.rotation.x = Math.sin(elapsed * 0.6) * 0.18
      outerRing.rotation.z = -elapsed * 0.22
      outerRing.rotation.y = Math.cos(elapsed * 0.5) * 0.22

      sheenLight.position.x = Math.sin(elapsed * 1.05) * 2.8
      sheenLight.position.y = Math.cos(elapsed * 0.8) * 1.8

      let anyShardAlive = false
      for (let i = 0; i < SHARD_COUNT; i++) {
        const s = shards[i]
        s.life += dt
        if (s.life < s.maxLife) {
          anyShardAlive = true
          s.vel.y -= 1.45 * dt
          s.vel.multiplyScalar(Math.exp(-0.45 * dt))
          s.pos.addScaledVector(s.vel, dt)
          s.rot.x += s.spin.x * dt
          s.rot.y += s.spin.y * dt
          s.rot.z += s.spin.z * dt
          const fade = Math.pow(1 - s.life / s.maxLife, 1.4)
          dummy.position.copy(s.pos)
          dummy.rotation.copy(s.rot)
          dummy.scale.setScalar(s.scale * fade)
        } else {
          dummy.scale.setScalar(0)
        }
        dummy.updateMatrix()
        shardMesh.setMatrixAt(i, dummy.matrix)
      }
      shardMesh.visible = anyShardAlive
      if (anyShardAlive) shardMesh.instanceMatrix.needsUpdate = true

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('pointerleave', onLeave)
      cardHandle.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      outerRingGeo.dispose()
      outerRingMat.dispose()
      shardGeo.dispose()
      shardMat.dispose()
      renderer.dispose()
    }
  }, [version, card.code, card.name, card.rarity, proxyUrl, revealKey, reduced, compact])

  if (webglFailed) {
    const src = directUrl ?? proxyUrl
    return (
      <div className={`relative flex ${heightClass} w-full items-center justify-center rounded-[18px] border border-[var(--vc-border-strong)] bg-[#260B0E] p-4`}>
        {src ? (
          <img src={src} alt={card.name} width={236} height={344} referrerPolicy="no-referrer" className="h-full w-auto rounded-lg object-contain shadow-lg" />
        ) : (
          <div className="rounded-[16px] border border-[#f59e0b] px-6 py-8 text-center" style={{ background: rarityInfo.soft, color: '#230a0d' }}>
            <div className="font-mono text-2xl font-black">{card.code}</div>
            <div className="mt-1 font-extrabold">{card.name}</div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      className={`relative ${heightClass} w-full overflow-hidden rounded-[18px] border border-[var(--vc-border-strong)] bg-[radial-gradient(circle_at_50%_40%,#481920_0%,#260B0E_64%,#160507_100%)]`}
    >
      <div ref={hostRef} className="size-full" aria-label={`Tampilan 3D kartu ${card.name} (${rarityInfo.label})`} />
      <span className="pointer-events-none absolute bottom-2 right-2 rounded-[8px] border border-[#843e46] bg-[#230a0d]/85 px-2.5 py-1 text-[11px] font-bold text-[#fff3d1]">
        {reduced ? 'Kartu 3D' : 'Geser kartu untuk putar 3D'}
      </span>
    </div>
  )
}
