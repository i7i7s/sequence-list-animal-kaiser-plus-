import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, Expand, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { rareCardArt, rareCardArtDirect } from '@/lib/art'
import { catalogArt } from '@/lib/collection'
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
import { emitFx } from '@/lib/three/fxBus'
import { RarityTag } from '@/components/CardButton'

export interface FeaturedPrize {
  card: Card
  spots: { deck: string; position: number }[]
}

interface Props {
  version: VersionId
  items: readonly FeaturedPrize[]
  selectedCode: string | null
  activeIndex?: number
  onActiveChange?: (item: FeaturedPrize, index: number) => void
  onSelect: (code: string) => void
  onReplayIntro?: () => void
  onOpenImmersive?: () => void
  stageHeightClass?: string
  immersive?: boolean
  showQuickPicker?: boolean
  showFooterCardInfo?: boolean
}

/**
 * Galeri Hadiah Utama 3D interaktif berbasis Three.js dengan material foil per kelangkaan,
 * pencahayaan studio Velvet Crimson, gestur sentuh yang aman untuk scroll, serta jeda otomatis saat di luar layar.
 */
export function PrizeCarousel3D({
  version,
  items,
  selectedCode,
  activeIndex,
  onActiveChange,
  onSelect,
  onReplayIntro,
  onOpenImmersive,
  stageHeightClass = 'h-60 sm:h-72 lg:h-[360px]',
  immersive = false,
  showQuickPicker = true,
  showFooterCardInfo = false,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const regionRef = useRef<HTMLDivElement>(null)
  const { effectiveReducedMotion, effectiveGraphicsQuality } = useSettings()
  const reduced = effectiveReducedMotion
  const lowPerf = effectiveGraphicsQuality === 'low'

  const [internalActive, setInternalActive] = useState(activeIndex ?? 0)
  const active = typeof activeIndex === 'number' ? activeIndex : internalActive
  const [flipped, setFlipped] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const [resetTick, setResetTick] = useState(0)
  const [webglFailed, setWebglFailed] = useState(false)

  const activeRef = useRef(active)
  activeRef.current = active
  const flippedRef = useRef(flipped)
  flippedRef.current = flipped
  const zoomedRef = useRef(zoomed)
  zoomedRef.current = zoomed
  const selectedRef = useRef(selectedCode)
  selectedRef.current = selectedCode
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const onActiveChangeRef = useRef(onActiveChange)
  onActiveChangeRef.current = onActiveChange

  const renderNowRef = useRef<(() => void) | null>(null)
  const resetPoseRef = useRef<(() => void) | null>(null)

  const setActiveSafe = useCallback(
    (updater: number | ((prev: number) => number)) => {
      setInternalActive((prev) => {
        const base = typeof activeIndex === 'number' ? activeIndex : prev
        const raw = typeof updater === 'function' ? updater(base) : updater
        const nextIdx = ((raw % items.length) + items.length) % items.length
        const item = items[nextIdx]
        if (item) onActiveChangeRef.current?.(item, nextIdx)
        return nextIdx
      })
    },
    [activeIndex, items],
  )

  useEffect(() => {
    if (!selectedCode || typeof activeIndex === 'number') return
    const idx = items.findIndex((x) => x.card.code === selectedCode)
    if (idx >= 0) {
      setInternalActive(idx)
      setFlipped(false)
    }
  }, [selectedCode, items, activeIndex])

  useEffect(() => {
    if (typeof activeIndex === 'number') return
    setInternalActive(0)
    setFlipped(false)
    setZoomed(false)
  }, [version, activeIndex])

  const step = useCallback(
    (delta: number) => {
      if (items.length <= 1) return
      setFlipped(false)
      playSfx('card-flip')
      setActiveSafe((i) => i + delta)
    },
    [items.length, setActiveSafe],
  )

  const handleResetOrientation = useCallback(() => {
    setFlipped(false)
    setZoomed(false)
    setResetTick((n) => n + 1)
    resetPoseRef.current?.()
    renderNowRef.current?.()
  }, [])

  useEffect(() => {
    renderNowRef.current?.()
  }, [active, flipped, zoomed, resetTick])

  useEffect(() => {
    const host = hostRef.current
    if (!host || items.length === 0) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !lowPerf, powerPreference: lowPerf ? 'low-power' : 'default' })
    } catch {
      setWebglFailed(true)
      return
    }

    const dprCap = lowPerf ? 1.25 : 2
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap))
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

    const camera = new THREE.PerspectiveCamera(immersive ? 36 : 37, 1, 0.1, 60)
    camera.position.set(0, 0.18, 6.2)

    scene.add(new THREE.AmbientLight(0xfff5f5, lowPerf ? 1.5 : 1.1))
    const key = new THREE.DirectionalLight(0xfff3d1, 2.0)
    key.position.set(2.5, 4.4, 5.4)
    scene.add(key)

    const crimsonRim = new THREE.PointLight(0xe11d48, 8.5, 18)
    crimsonRim.position.set(-3.4, 1.5, 3.0)
    scene.add(crimsonRim)

    const rarityRim = new THREE.PointLight(rarityAccentHex(items[activeRef.current]?.card.rarity ?? 'GOLD'), 8.2, 16)
    rarityRim.position.set(3.2, 1.8, 2.8)
    scene.add(rarityRim)

    const sweepLight = new THREE.PointLight(0xfff3d1, 5.5, 14)
    sweepLight.position.set(2.5, 0.2, 4.2)
    scene.add(sweepLight)

    const shadowPlane = createContactShadowMesh(2.55, 1.15)
    shadowPlane.mesh.position.set(0, -1.78, 0.72)
    scene.add(shadowPlane.mesh)

    const stageRingGeo = new THREE.RingGeometry(1.5, 1.63, 64)
    const stageRingMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.44 })
    const stageRing = new THREE.Mesh(stageRingGeo, stageRingMat)
    stageRing.rotation.x = -Math.PI / 2
    stageRing.position.y = -1.8
    scene.add(stageRing)

    const outerHaloGeo = new THREE.RingGeometry(1.82, 1.87, 64)
    const outerHaloMat = new THREE.MeshBasicMaterial({ color: 0xf87171, side: THREE.DoubleSide, transparent: true, opacity: 0.26 })
    const outerHalo = new THREE.Mesh(outerHaloGeo, outerHaloMat)
    outerHalo.rotation.x = -Math.PI / 2
    outerHalo.position.y = -1.82
    scene.add(outerHalo)

    // Partikel emas halus khusus mode HIGH non-reduced
    const SPARK_COUNT = lowPerf || reduced ? 0 : 18
    let sparkPoints: THREE.Points | null = null
    let sparkGeo: THREE.BufferGeometry | null = null
    let sparkMat: THREE.PointsMaterial | null = null
    const sparkSeeds = Array.from({ length: SPARK_COUNT }, (_, i) => ({
      angle: (i / Math.max(1, SPARK_COUNT)) * Math.PI * 2,
      radius: 1.45 + (i % 3) * 0.42,
      y: -1.1 + ((i * 0.37) % 2.4),
      speed: 0.35 + (i % 4) * 0.12,
    }))
    if (SPARK_COUNT > 0) {
      const sparkPos = new Float32Array(SPARK_COUNT * 3)
      sparkGeo = new THREE.BufferGeometry()
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3))
      sparkMat = new THREE.PointsMaterial({
        color: 0xfde68a,
        size: 0.06,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
      sparkPoints = new THREE.Points(sparkGeo, sparkMat)
      scene.add(sparkPoints)
    }

    let requestSingleRender = () => {}

    const handles: ArcadeCardHandle[] = items.map((item) => {
      const proxy = rareCardArt(version, item.card.code, item.card.rarity) ?? catalogArt(version, item.card.code).proxy
      const direct = rareCardArtDirect(version, item.card.code, item.card.rarity) ?? catalogArt(version, item.card.code).direct
      const h = createArcadeCardMesh(item.card, proxy, {
        quality: lowPerf ? 'low' : 'high',
        fallbackUrl: direct,
        onTextureReady: () => requestSingleRender(),
      })
      scene.add(h.group)
      return h
    })

    let baseCamZ = 6.0
    const resize = () => {
      const w = host.clientWidth || 320
      const h = host.clientHeight || 260
      camera.aspect = w / h
      baseCamZ = w < 480 ? 6.45 : immersive ? 6.85 : 6.1
      camera.position.z = zoomedRef.current ? baseCamZ * 0.74 : baseCamZ
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
      requestSingleRender()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let isPointerDown = false
    let downX = 0
    let downY = 0
    let lastX = 0
    let lastY = 0
    let swiped = false
    let hoverX = 0
    let hoverY = 0
    let dragRotY = 0
    let dragRotX = 0

    resetPoseRef.current = () => {
      dragRotY = 0
      dragRotX = 0
      hoverX = 0
      hoverY = 0
    }

    const onDown = (e: PointerEvent) => {
      isPointerDown = true
      downX = e.clientX
      downY = e.clientY
      lastX = e.clientX
      lastY = e.clientY
      swiped = false
    }

    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        hoverX = ((e.clientX - rect.left) / rect.width) * 2 - 1
        hoverY = ((e.clientY - rect.top) / rect.height) * 2 - 1
      }
      if (!isPointerDown) return

      const totalDx = e.clientX - downX
      const totalDy = e.clientY - downY
      const stepDx = e.clientX - lastX
      const stepDy = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY

      // Pastikan gestur miring ke bawah tetap membiarkan scroll vertikal halaman tanpa memicu geser kartu
      if (e.pointerType === 'mouse' || Math.abs(totalDx) > Math.abs(totalDy) * 1.15) {
        dragRotY = THREE.MathUtils.clamp(dragRotY + stepDx * 0.009, -0.85, 0.85)
        dragRotX = THREE.MathUtils.clamp(dragRotX + stepDy * 0.005, -0.35, 0.35)
        if (reduced) requestSingleRender()
      }

      if (Math.abs(totalDx) > 58 && Math.abs(totalDx) > Math.abs(totalDy) * 1.5 && !swiped) {
        swiped = true
        dragRotY = 0
        dragRotX = 0
        setFlipped(false)
        playSfx('card-flip')
        setActiveSafe((curr) => curr + (totalDx < 0 ? 1 : -1))
      }
    }

    const onUp = (e: PointerEvent) => {
      if (!isPointerDown) return
      isPointerDown = false
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY)
      if (swiped || dist > 10) return

      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)

      // Urutkan berdasar jarak kamera terdekat agar tidak pernah menembus kartu terdepan
      const hits = raycaster.intersectObjects(
        handles.map((h) => h.group),
        true,
      )
      if (hits.length === 0) return
      const hitObj = hits[0].object
      const hitIndex = handles.findIndex((h) => {
        let cur: THREE.Object3D | null = hitObj
        while (cur) {
          if (cur === h.group) return true
          cur = cur.parent
        }
        return false
      })
      if (hitIndex < 0) return

      if (hitIndex === activeRef.current) {
        onSelectRef.current(items[hitIndex].card.code)
        playSfx('coin-plus')
        emitFx({ type: 'coin', color: RARITY[items[hitIndex].card.rarity].solid })
      } else {
        setFlipped(false)
        playSfx('card-flip')
        setActiveSafe(hitIndex)
      }
    }

    const onCancel = () => {
      isPointerDown = false
      swiped = false
    }

    const onLeave = () => {
      isPointerDown = false
      hoverX = 0
      hoverY = 0
    }

    const onDblClick = () => {
      setZoomed((z) => !z)
    }

    const el = renderer.domElement
    el.style.touchAction = 'pan-y'
    el.style.cursor = 'grab'
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onCancel)
    el.addEventListener('pointerleave', onLeave)
    el.addEventListener('dblclick', onDblClick)

    const onContextLost = (e: Event) => {
      e.preventDefault()
      setWebglFailed(true)
    }
    el.addEventListener('webglcontextlost', onContextLost)

    const len = items.length
    let smoothIndex = activeRef.current
    let indexVel = 0
    let smoothHoverX = 0
    let smoothHoverY = 0
    const flipAngles = items.map(() => 0)
    const flipVels = items.map(() => 0)

    const shortestDelta = (idx: number, center: number) => {
      let d = idx - center
      while (d > len / 2) d -= len
      while (d < -len / 2) d += len
      return d
    }

    const layoutCards = (time: number, dt: number) => {
      let diff = activeRef.current - smoothIndex
      while (diff > len / 2) diff -= len
      while (diff < -len / 2) diff += len
      if (reduced) {
        smoothIndex = activeRef.current
        indexVel = 0
      } else {
        const stiffness = 68
        const damping = 15.5
        indexVel += (diff * stiffness - indexVel * damping) * dt
        smoothIndex += indexVel * dt
      }

      if (!isPointerDown && !reduced) {
        dragRotY *= Math.exp(-3.4 * dt)
        dragRotX *= Math.exp(-3.4 * dt)
      }

      const hoverDecay = 1 - Math.exp(-6.5 * dt)
      smoothHoverX = reduced ? 0 : THREE.MathUtils.lerp(smoothHoverX, hoverX, hoverDecay)
      smoothHoverY = reduced ? 0 : THREE.MathUtils.lerp(smoothHoverY, hoverY, hoverDecay)

      const targetZ = zoomedRef.current ? Math.max(4.1, baseCamZ * 0.74) : baseCamZ
      camera.position.z = reduced ? targetZ : THREE.MathUtils.lerp(camera.position.z, targetZ, 1 - Math.exp(-8 * dt))

      const activeItem = items[activeRef.current]
      if (activeItem) {
        rarityRim.color.setHex(rarityAccentHex(activeItem.card.rarity))
      }

      for (let i = 0; i < len; i++) {
        const d = shortestDelta(i, smoothIndex)
        const absD = Math.abs(d)
        const handle = handles[i]
        const isCenter = absD < 0.35
        const isSelected = selectedRef.current === items[i].card.code

        const targetFlip = i === activeRef.current && flippedRef.current ? Math.PI : 0
        if (reduced) {
          flipAngles[i] = targetFlip
          flipVels[i] = 0
        } else {
          const fStiff = 54
          const fDamp = 13.0
          flipVels[i] += ((targetFlip - flipAngles[i]) * fStiff - flipVels[i] * fDamp) * dt
          flipAngles[i] += flipVels[i] * dt
        }

        const flipArcY = Math.sin(Math.min(Math.PI, Math.max(0, flipAngles[i]))) * 0.22
        const flipPushZ = Math.sin(Math.min(Math.PI, Math.max(0, flipAngles[i]))) * 0.26

        handle.selectMesh.visible = isSelected
        const x = d * 2.15
        const z = (isCenter ? 0.72 - absD * 0.88 : -0.45 - absD * 0.78) + flipPushZ
        const floatY = (reduced ? 0 : Math.sin(time * 1.4 + i * 0.9) * (isCenter ? 0.065 : 0.03)) + flipArcY
        const scale = isCenter ? (immersive ? 1.1 : 1.06) - absD * 0.14 : Math.max(0.68, 0.9 - absD * 0.1)

        handle.group.position.set(x, floatY, z)
        handle.group.scale.setScalar(scale)

        const rotY =
          -d * 0.44 +
          flipAngles[i] +
          (isCenter ? dragRotY + (reduced ? -0.08 : smoothHoverX * 0.22 + Math.sin(time * 0.7) * 0.06) : 0)
        const rotX = isCenter ? dragRotX + (reduced ? 0.02 : smoothHoverY * 0.12) : 0
        handle.group.rotation.set(rotX, rotY, 0)
        handle.group.visible = absD < 3.4
        if (isCenter) handle.updateTiltHighlight(rotX, rotY)
      }

      if (sparkPoints && sparkGeo) {
        const showSparks = activeItem && (activeItem.card.rarity === 'ULTRA' || activeItem.card.rarity === 'GOLD')
        sparkPoints.visible = Boolean(showSparks)
        if (showSparks) {
          const posAttr = sparkGeo.attributes.position as THREE.BufferAttribute
          for (let i = 0; i < SPARK_COUNT; i++) {
            const s = sparkSeeds[i]
            const ang = s.angle + time * s.speed
            const py = ((s.y + time * 0.35 * s.speed + 1.1) % 2.4) - 1.1
            posAttr.setXYZ(i, Math.cos(ang) * s.radius, py, Math.sin(ang) * 0.65 + 0.5)
          }
          posAttr.needsUpdate = true
        }
      }
    }

    let raf = 0
    let isInView = true
    const clock = new THREE.Clock()
    let elapsed = 0

    const renderOnce = () => {
      layoutCards(elapsed, 0.016)
      renderer.render(scene, camera)
    }
    requestSingleRender = renderOnce
    renderNowRef.current = renderOnce

    const animate = () => {
      if (reduced || !isInView || document.hidden) {
        raf = 0
        return
      }
      raf = requestAnimationFrame(animate)
      const dt = Math.min(clock.getDelta(), 0.05)
      elapsed += dt
      layoutCards(elapsed, dt)
      stageRing.rotation.z = elapsed * 0.32
      outerHalo.rotation.z = -elapsed * 0.2
      sweepLight.position.x = Math.sin(elapsed * 1.45) * 3.0
      renderer.render(scene, camera)
    }

    const startOrStopLoop = () => {
      if (reduced) {
        cancelAnimationFrame(raf)
        raf = 0
        renderOnce()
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
        startOrStopLoop()
      },
      { threshold: 0.05 },
    )
    io.observe(host)

    const onVisibility = () => startOrStopLoop()
    document.addEventListener('visibilitychange', onVisibility)

    resize()
    startOrStopLoop()

    return () => {
      renderNowRef.current = null
      resetPoseRef.current = null
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onCancel)
      el.removeEventListener('pointerleave', onLeave)
      el.removeEventListener('dblclick', onDblClick)
      el.removeEventListener('webglcontextlost', onContextLost)
      handles.forEach((h) => h.dispose())
      shadowPlane.dispose()
      stageRingGeo.dispose()
      stageRingMat.dispose()
      outerHaloGeo.dispose()
      outerHaloMat.dispose()
      sparkGeo?.dispose()
      sparkMat?.dispose()
      envMap?.dispose()
      renderer.dispose()
    }
  }, [version, items, reduced, lowPerf, immersive, setActiveSafe])

  const current = items[active] ?? items[0]
  if (!current) return null
  const isPicked = selectedCode === current.card.code
  const r = RARITY[current.card.rarity]

  if (webglFailed) {
    return (
      <div className="vc-card-surface rounded-[22px] p-4">
        <p className="text-xs font-extrabold text-[var(--vc-text-muted)]">Mode tampilan ringkas aktif (WebGL tidak tersedia).</p>
        <ul className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {items.map((f, idx) => {
            const on = selectedCode === f.card.code
            const artUrl = rareCardArt(version, f.card.code, f.card.rarity) ?? catalogArt(version, f.card.code).proxy
            return (
              <li key={f.card.code}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setActiveSafe(idx)
                    onSelect(f.card.code)
                  }}
                  className={`flex min-h-14 w-full items-center gap-2.5 rounded-[14px] border p-2.5 text-left transition-colors ${
                    on
                      ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)] shadow-md'
                      : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)]'
                  }`}
                >
                  <img
                    src={artUrl}
                    alt={f.card.name}
                    width={42}
                    height={61}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-14 w-10 shrink-0 rounded-[6px] border border-[var(--vc-border)] object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <RarityTag rarity={f.card.rarity} />
                    <span className="mt-0.5 block truncate text-xs font-extrabold">{f.card.name}</span>
                    <span className="block font-mono text-[10px] font-bold opacity-80">{f.card.code}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  return (
    <div
      ref={regionRef}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault()
          step(-1)
        } else if (e.key === 'ArrowRight') {
          e.preventDefault()
          step(1)
        } else if (e.key === ' ') {
          e.preventDefault()
          playSfx('card-flip')
          setFlipped((f) => !f)
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault()
          handleResetOrientation()
        }
      }}
      className="vc-card-surface flex flex-col overflow-hidden rounded-[22px] focus:outline-none"
      aria-label={`Panggung kartu 3D, sedang menyorot ${current.card.name}`}
    >
      {/* Area Panggung WebGL bersih tanpa tombol menutupi ilustrasi kartu */}
      <div className={`relative w-full bg-[radial-gradient(circle_at_50%_42%,#481920_0%,#260B0E_62%,#160507_100%)] ${stageHeightClass}`}>
        <div ref={hostRef} className="size-full" />

        <div className="pointer-events-none absolute left-3 top-2.5 flex items-center gap-1.5">
          <span className="rounded-[8px] border border-[#843e46] bg-[#230a0d]/85 px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#fff3d1]">
            {active + 1} / {items.length}
          </span>
          {isPicked && (
            <span className="rounded-[8px] bg-[#fff3d1] px-2.5 py-1 text-[10px] font-black text-[#230A0D]">
              DIINCAR
            </span>
          )}
        </div>
      </div>

      {/* Bilah Kontrol Arkade di luar karya kartu */}
      <div className="vc-landscape-controls flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Kartu sebelumnya"
            onClick={() => step(-1)}
            className="flex size-11 items-center justify-center rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)] active:scale-95"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Kartu berikutnya"
            onClick={() => step(1)}
            className="flex size-11 items-center justify-center rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)] active:scale-95"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-pressed={flipped}
            onClick={() => {
              playSfx('card-flip')
              setFlipped((f) => !f)
            }}
            className={`min-h-11 rounded-[11px] border px-3 text-xs font-extrabold transition-colors active:scale-95 ${
              flipped
                ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
            }`}
          >
            {flipped ? 'Lihat depan' : 'Balik kartu'}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={zoomed ? 'Perkecil kartu' : 'Perbesar kartu'}
            aria-pressed={zoomed}
            onClick={() => setZoomed((z) => !z)}
            title={zoomed ? 'Perkecil (Klik ganda)' : 'Perbesar (Klik ganda)'}
            className="flex size-11 items-center justify-center rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]"
          >
            {zoomed ? <ZoomOut className="size-4" aria-hidden="true" /> : <ZoomIn className="size-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            aria-label="Reset sudut kartu"
            onClick={handleResetOrientation}
            title="Reset sudut (R)"
            className="flex size-11 items-center justify-center rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
          </button>
          {onReplayIntro && !reduced && (
            <button
              type="button"
              onClick={onReplayIntro}
              aria-label="Putar intro arena 3D"
              title="Putar intro 3D"
              className="flex size-11 items-center justify-center rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-gold)] hover:border-[var(--vc-gold)]"
            >
              <Play className="size-4" aria-hidden="true" />
            </button>
          )}
          {onOpenImmersive && (
            <button
              type="button"
              onClick={onOpenImmersive}
              className="flex min-h-11 items-center gap-1.5 rounded-[11px] border border-[var(--vc-gold)] bg-[var(--vc-cream)] px-3 text-xs font-extrabold text-[var(--vc-cream-ink)] active:scale-95"
            >
              <Expand className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Mode Imersif</span>
            </button>
          )}
        </div>
      </div>

      {/* Info kartu opsional & daftar pilih cepat di bawah panggung */}
      {(showFooterCardInfo || showQuickPicker) && (
        <div className="vc-landscape-hide border-t border-[var(--vc-border)]/75 bg-[var(--vc-card)] p-3">
          {showFooterCardInfo && (
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <RarityTag rarity={current.card.rarity} />
                  <span className="font-mono text-xs font-extrabold text-[var(--vc-text-muted)]">{current.card.code}</span>
                </div>
                <div className="vc-font-display mt-0.5 truncate text-lg font-bold text-[var(--vc-text)]">{current.card.name}</div>
              </div>
              <button
                type="button"
                aria-pressed={isPicked}
                onClick={() => {
                  onSelect(current.card.code)
                  playSfx('coin-plus')
                  emitFx({ type: 'coin', color: r.solid })
                }}
                className={`min-h-11 shrink-0 rounded-[11px] border px-4 text-xs font-extrabold transition-transform active:scale-95 ${
                  isPicked
                    ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                    : 'border-[var(--vc-border-strong)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)]'
                }`}
              >
                {isPicked ? 'Sedang diincar' : 'Incar kartu ini'}
              </button>
            </div>
          )}

          {showQuickPicker && (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Pilih kartu hadiah utama">
              {items.map((f, i) => {
                const on = i === active
                const targeted = selectedCode === f.card.code
                return (
                  <button
                    key={f.card.code}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => {
                      setFlipped(false)
                      playSfx('card-flip')
                      setActiveSafe(i)
                    }}
                    className={`min-h-10 shrink-0 rounded-[10px] border px-3 text-xs font-extrabold transition-colors ${
                      on
                        ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                        : targeted
                          ? 'border-[var(--vc-border-strong)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)]'
                          : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
                    }`}
                  >
                    {targeted ? '* ' : ''}
                    {f.card.name}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
