import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RotateCcw, RotateCw } from 'lucide-react'
import { rareCardArt, rareCardArtDirect, resolveCardArt } from '@/lib/art'
import { RARITY } from '@/lib/look'
import type { Card } from '@/lib/predictor'
import { useSettings } from '@/lib/settings'
import { playSfx } from '@/lib/sound'
import type { VersionId } from '@/lib/version'
import {
  createArcadeCardMesh,
  createContactShadowMesh,
  createVelvetEnvMap,
  rarityAccentHex,
  type ArcadeCardHandle,
} from '@/lib/three/cardTexture'

interface CardRevealInput {
  code: string
  name: string
  rarity: Card['rarity']
  artVersion?: 'v1' | 'v2' | 'v3' | 'v4'
  artCode?: string
  externalImageUrl?: string
}

interface Props {
  version: VersionId
  card: CardRevealInput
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

/**
 * Panggung kartu tunggal 3D Three.js yang mempertahankan satu renderer WebGL saat kartu berganti,
 * lengkap dengan jeda otomatis offscreen, kontrol Balik/Reset di luar area ilustrasi, dan fallback grafis rendah.
 */
export function CardReveal3D({ version, card, revealKey, heightClass = 'h-72 sm:h-80', compact = false }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const { effectiveReducedMotion, effectiveGraphicsQuality } = useSettings()
  const reduced = effectiveReducedMotion
  const lowPerf = effectiveGraphicsQuality === 'low'

  const [webglFailed, setWebglFailed] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const flippedRef = useRef(flipped)
  flippedRef.current = flipped

  const resolved = resolveCardArt(
    {
      code: card.code,
      name: card.name,
      artVersion: card.artVersion,
      artCode: card.artCode,
      externalImageUrl: card.externalImageUrl,
    },
    version,
  )
  const proxyUrl = rareCardArt(version, card.code, card.rarity) ?? resolved.primary
  const directUrl = rareCardArtDirect(version, card.code, card.rarity) ?? resolved.fallback
  const rarityInfo = RARITY[card.rarity]

  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer
    scene: THREE.Scene
    camera: THREE.PerspectiveCamera
    cardHandle: ArcadeCardHandle | null
    ringMat: THREE.MeshStandardMaterial
    accentRim: THREE.PointLight
    shardMat: THREE.MeshStandardMaterial
    triggerReveal: () => void
    resetPose: () => void
    renderStatic: () => void
  } | null>(null)

  useEffect(() => {
    setFlipped(false)
  }, [revealKey])

  // Bangun konteks WebGL satu kali (hanya rebuilt jika mode reduced/quality/compact berubah)
  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !lowPerf, powerPreference: lowPerf ? 'low-power' : 'default' })
    } catch {
      setWebglFailed(true)
      return
    }

    const dpr = Math.min(window.devicePixelRatio || 1, lowPerf ? 1.25 : 2)
    renderer.setPixelRatio(dpr)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    host.innerHTML = ''
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const envMap = lowPerf ? null : createVelvetEnvMap(renderer)
    if (envMap) scene.environment = envMap

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40)
    camera.position.set(0, 0.05, compact ? 5.65 : 5.35)

    scene.add(new THREE.AmbientLight(0xfff5f5, lowPerf ? 1.52 : 1.15))

    const keyLight = new THREE.DirectionalLight(0xfff3d1, 1.95)
    keyLight.position.set(2.8, 3.6, 4.5)
    scene.add(keyLight)

    const crimsonRim = new THREE.PointLight(0xe11d48, 8.5, 15)
    crimsonRim.position.set(-2.8, 1.6, 2.2)
    scene.add(crimsonRim)

    const accentRim = new THREE.PointLight(0xf59e0b, 8, 14)
    accentRim.position.set(2.4, 1.8, 2.4)
    scene.add(accentRim)

    const sheenLight = new THREE.PointLight(0xfff3d1, 6.0, 11)
    sheenLight.position.set(2.2, -1.2, 3.4)
    scene.add(sheenLight)

    const shadow = createContactShadowMesh(2.05, 0.9)
    shadow.mesh.position.set(0, -1.78, 0)
    scene.add(shadow.mesh)

    const ringGeo = new THREE.TorusGeometry(1.72, 0.04, 16, 72)
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      metalness: 0.75,
      roughness: 0.25,
      transparent: true,
      opacity: 0.78,
    })
    const auraRing = new THREE.Mesh(ringGeo, ringMat)
    auraRing.position.z = -0.65
    scene.add(auraRing)

    const outerRingGeo = new THREE.TorusGeometry(2.05, 0.018, 12, 72)
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.45,
    })
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat)
    outerRing.position.z = -0.95
    scene.add(outerRing)

    const SHARD_COUNT = lowPerf || reduced ? 0 : 28
    const shardGeo = new THREE.OctahedronGeometry(0.08, 0)
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.36,
      metalness: 0.85,
      roughness: 0.2,
    })
    const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, Math.max(1, SHARD_COUNT))
    if (SHARD_COUNT > 0) scene.add(shardMesh)

    const shards: Shard[] = []
    const dummy = new THREE.Object3D()
    const seedShards = () => {
      shards.length = 0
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
          maxLife: 1.45 + Math.random() * 0.85,
        })
      }
    }
    seedShards()

    let dragging = false
    let lastX = 0
    let lastY = 0
    let dragRotY = 0
    let dragRotX = 0
    let hoverX = 0
    let hoverY = 0
    let targetRotY = 0
    let targetRotX = 0
    let flipAngle = 0
    let revealElapsed = 0

    const renderStatic = () => {
      const handle = sceneRef.current?.cardHandle
      if (handle) {
        const flipTarget = flippedRef.current ? Math.PI : 0
        handle.group.rotation.set(dragRotX + 0.03, dragRotY + flipTarget - 0.12, 0)
        handle.group.position.set(0, 0, 0)
        handle.group.scale.setScalar(1)
        handle.updateTiltHighlight(dragRotX, dragRotY)
      }
      renderer.render(scene, camera)
    }

    const resize = () => {
      const w = host.clientWidth || 300
      const h = host.clientHeight || 280
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
      renderStatic()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    const onDown = (e: PointerEvent) => {
      dragging = true
      lastX = e.clientX
      lastY = e.clientY
      renderer.domElement.style.cursor = 'grabbing'
    }
    const onMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lastX
        const dy = e.clientY - lastY
        lastX = e.clientX
        lastY = e.clientY
        dragRotY += dx * 0.013
        dragRotX = THREE.MathUtils.clamp(dragRotX + dy * 0.008, -0.55, 0.55)
        if (reduced) renderStatic()
      } else {
        const rect = renderer.domElement.getBoundingClientRect()
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
        hoverX = nx * 0.3
        hoverY = ny * 0.18
      }
    }
    const onUp = () => {
      dragging = false
      renderer.domElement.style.cursor = 'grab'
    }
    const onLeave = () => {
      dragging = false
      renderer.domElement.style.cursor = 'grab'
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

    const onContextLost = (e: Event) => {
      e.preventDefault()
      setWebglFailed(true)
    }
    el.addEventListener('webglcontextlost', onContextLost)

    sceneRef.current = {
      renderer,
      scene,
      camera,
      cardHandle: null,
      ringMat,
      accentRim,
      shardMat,
      triggerReveal: () => {
        revealElapsed = 0
        seedShards()
      },
      resetPose: () => {
        dragRotY = 0
        dragRotX = 0
        hoverX = 0
        hoverY = 0
        renderStatic()
      },
      renderStatic,
    }

    let raf = 0
    let isInView = true
    const clock = new THREE.Clock()
    let elapsed = 0

    const animate = () => {
      if (reduced || !isInView || document.hidden) {
        raf = 0
        return
      }
      raf = requestAnimationFrame(animate)
      const dt = Math.min(clock.getDelta(), 0.05)
      elapsed += dt
      revealElapsed += dt

      const handle = sceneRef.current?.cardHandle
      if (handle) {
        const introT = Math.min(revealElapsed / 1.4, 1)
        const easeOut = 1 - Math.pow(1 - introT, 5)
        const introSpin = (1 - easeOut) * Math.PI * 2
        const introRise = (1 - easeOut) * -0.95
        const introScale = 0.72 + easeOut * 0.28

        if (!dragging) {
          dragRotY *= Math.exp(-1.6 * dt)
          dragRotX *= Math.exp(-1.6 * dt)
        }

        const flipGoal = flippedRef.current ? Math.PI : 0
        flipAngle = THREE.MathUtils.lerp(flipAngle, flipGoal, 1 - Math.exp(-9 * dt))

        const idleRotY = Math.sin(elapsed * 0.75) * 0.16
        const idleRotX = Math.cos(elapsed * 0.6) * 0.05
        const desiredY = introSpin + flipAngle + idleRotY + dragRotY + hoverX
        const desiredX = idleRotX + dragRotX + hoverY

        const follow = 1 - Math.exp(-7 * dt)
        targetRotY = THREE.MathUtils.lerp(targetRotY, desiredY, follow)
        targetRotX = THREE.MathUtils.lerp(targetRotX, desiredX, follow)

        handle.group.rotation.set(targetRotX, targetRotY, Math.sin(elapsed * 0.75) * 0.02)
        handle.group.position.y = introRise + Math.sin(elapsed * 1.4) * 0.06
        handle.group.scale.setScalar(introScale)
        handle.updateTiltHighlight(targetRotX, targetRotY)
      }

      auraRing.rotation.z = elapsed * 0.34
      auraRing.rotation.x = Math.sin(elapsed * 0.6) * 0.18
      outerRing.rotation.z = -elapsed * 0.22
      outerRing.rotation.y = Math.cos(elapsed * 0.5) * 0.22
      sheenLight.position.x = Math.sin(elapsed * 1.05) * 2.8
      sheenLight.position.y = Math.cos(elapsed * 0.8) * 1.8

      if (SHARD_COUNT > 0) {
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
      }

      renderer.render(scene, camera)
    }

    const syncLoop = () => {
      if (reduced) {
        cancelAnimationFrame(raf)
        raf = 0
        renderStatic()
        return
      }
      if (isInView && !document.hidden && !raf) {
        clock.getDelta()
        raf = requestAnimationFrame(animate)
      } else if ((!isInView || document.hidden) && raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    const io = new IntersectionObserver(
      (entries) => {
        isInView = entries.some((entry) => entry.isIntersecting)
        syncLoop()
      },
      { threshold: 0.05 },
    )
    io.observe(host)

    const onVisibility = () => syncLoop()
    document.addEventListener('visibilitychange', onVisibility)

    resize()
    syncLoop()

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('pointerleave', onLeave)
      el.removeEventListener('webglcontextlost', onContextLost)
      if (sceneRef.current?.cardHandle) {
        scene.remove(sceneRef.current.cardHandle.group)
        sceneRef.current.cardHandle.dispose()
      }
      sceneRef.current = null
      shadow.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      outerRingGeo.dispose()
      outerRingMat.dispose()
      shardGeo.dispose()
      shardMat.dispose()
      envMap?.dispose()
      renderer.dispose()
    }
  }, [reduced, lowPerf, compact])

  // Tukar objek kartu 3D di tempat tanpa membuat ulang konteks WebGL saat kartu atau tab berganti
  useEffect(() => {
    const ctx = sceneRef.current
    if (!ctx) return

    if (ctx.cardHandle) {
      ctx.scene.remove(ctx.cardHandle.group)
      ctx.cardHandle.dispose()
      ctx.cardHandle = null
    }

    const accent = rarityAccentHex(card.rarity)
    ctx.accentRim.color.setHex(accent)
    ctx.ringMat.color.setHex(accent)
    ctx.ringMat.emissive.setHex(accent)
    ctx.shardMat.emissive.setHex(accent)

    const nextHandle = createArcadeCardMesh(card, proxyUrl, {
      quality: lowPerf ? 'low' : 'high',
      fallbackUrl: directUrl,
      onTextureReady: () => ctx.renderStatic(),
    })
    ctx.scene.add(nextHandle.group)
    ctx.cardHandle = nextHandle
    ctx.triggerReveal()
    ctx.renderStatic()
  }, [version, card.code, card.name, card.rarity, proxyUrl, directUrl, revealKey, lowPerf])

  useEffect(() => {
    sceneRef.current?.renderStatic()
  }, [flipped])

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
    <div className="overflow-hidden rounded-[18px] border border-[var(--vc-border-strong)] bg-[#160507]">
      <div
        className={`relative ${heightClass} w-full bg-[radial-gradient(circle_at_50%_40%,#481920_0%,#260B0E_64%,#160507_100%)]`}
      >
        <div ref={hostRef} className="size-full" aria-label={`Tampilan 3D kartu ${card.name} (${rarityInfo.label})`} />
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-[#843e46]/70 bg-[#230a0d] px-3 py-1.5 text-[11px] font-bold text-[#f3c8cc]">
        <span>{reduced ? 'Tampilan 3D statis' : 'Geser kartu untuk memutar 360 derajat'}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playSfx('card-flip')
              setFlipped((f) => !f)
            }}
            className="flex min-h-9 items-center gap-1 rounded-[9px] border border-[#843e46] bg-[#361317] px-2.5 text-[11px] font-extrabold text-[#fff3d1] hover:border-[#f59e0b]"
          >
            <RotateCw className="size-3" aria-hidden="true" />
            <span>{flipped ? 'Depan' : 'Balik'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFlipped(false)
              sceneRef.current?.resetPose()
            }}
            aria-label="Reset sudut"
            title="Reset sudut"
            className="flex size-9 items-center justify-center rounded-[9px] border border-[#843e46] bg-[#361317] text-[#fff3d1] hover:border-[#f59e0b]"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
