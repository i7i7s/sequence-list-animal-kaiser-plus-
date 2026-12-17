import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { rareCardArt } from '@/lib/art'
import { catalogArt } from '@/lib/collection'
import { RARITY } from '@/lib/look'
import type { Card } from '@/lib/predictor'
import { playSfx } from '@/lib/sound'
import type { VersionId } from '@/lib/version'
import { createArcadeCardMesh, type ArcadeCardHandle } from '@/lib/three/cardTexture'
import { emitFx, useReducedMotionPref } from '@/lib/three/fxBus'
import { RarityTag } from '@/components/CardButton'

export interface FeaturedPrize {
  card: Card
  spots: { deck: string; position: number }[]
}

interface Props {
  version: VersionId
  items: readonly FeaturedPrize[]
  selectedCode: string | null
  onSelect: (code: string) => void
  onReplayIntro?: () => void
}

/**
 * Galeri Hadiah Utama 3D berbasis satu canvas Three.js bersama dengan pencahayaan Velvet Crimson & Emas Kaisar.
 * Semua kartu melayang dalam lengkungan 3D dengan gambar depan resmi dan punggung kartu asli Animal Kaiser Plus+.
 */
export function PrizeCarousel3D({ version, items, selectedCode, onSelect, onReplayIntro }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionPref()
  const [active, setActive] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [webglFailed, setWebglFailed] = useState(false)

  const activeRef = useRef(active)
  activeRef.current = active
  const flippedRef = useRef(flipped)
  flippedRef.current = flipped
  const selectedRef = useRef(selectedCode)
  selectedRef.current = selectedCode
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect

  useEffect(() => {
    if (!selectedCode) return
    const idx = items.findIndex((x) => x.card.code === selectedCode)
    if (idx >= 0) {
      setActive(idx)
      setFlipped(false)
    }
  }, [selectedCode, items])

  useEffect(() => {
    setActive(0)
    setFlipped(false)
  }, [version])

  const step = (delta: number) => {
    setFlipped(false)
    playSfx('card-flip')
    setActive((i) => (i + delta + items.length) % items.length)
  }

  useEffect(() => {
    const host = hostRef.current
    if (!host || items.length === 0) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'default' })
    } catch {
      setWebglFailed(true)
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    host.innerHTML = ''
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60)
    camera.position.set(0, 0.25, 6.7)

    // Pencahayaan panggung Velvet Crimson & Emas Kaisar
    scene.add(new THREE.AmbientLight(0xfff5f5, 1.32))
    const key = new THREE.DirectionalLight(0xfff3d1, 1.95)
    key.position.set(2.5, 4.2, 5.2)
    scene.add(key)

    const crimsonRim = new THREE.PointLight(0xe11d48, 9.5, 18)
    crimsonRim.position.set(-3.4, 1.5, 3.0)
    scene.add(crimsonRim)

    const goldRim = new THREE.PointLight(0xf59e0b, 7.5, 16)
    goldRim.position.set(3.2, 1.8, 2.8)
    scene.add(goldRim)

    const sweepLight = new THREE.PointLight(0xfff3d1, 6, 14)
    sweepLight.position.set(2.5, 0.2, 4.2)
    scene.add(sweepLight)

    // Cincin panggung emas & merah kaisar di bawah kartu
    const stageRingGeo = new THREE.RingGeometry(1.52, 1.66, 64)
    const stageRingMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    const stageRing = new THREE.Mesh(stageRingGeo, stageRingMat)
    stageRing.rotation.x = -Math.PI / 2
    stageRing.position.y = -1.78
    scene.add(stageRing)

    const outerHaloGeo = new THREE.RingGeometry(1.82, 1.88, 64)
    const outerHaloMat = new THREE.MeshBasicMaterial({ color: 0xf87171, side: THREE.DoubleSide, transparent: true, opacity: 0.28 })
    const outerHalo = new THREE.Mesh(outerHaloGeo, outerHaloMat)
    outerHalo.rotation.x = -Math.PI / 2
    outerHalo.position.y = -1.8
    scene.add(outerHalo)

    const handles: ArcadeCardHandle[] = items.map((item) => {
      const url = rareCardArt(version, item.card.code, item.card.rarity) ?? catalogArt(version, item.card.code).proxy
      const h = createArcadeCardMesh(item.card, url)
      scene.add(h.group)
      return h
    })

    const resize = () => {
      const w = host.clientWidth || 320
      const h = host.clientHeight || 300
      camera.aspect = w / h
      camera.position.z = w < 480 ? 6.5 : 6.1
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let downX = 0
    let downY = 0
    let swiped = false
    let hoverX = 0
    let hoverY = 0

    const onDown = (e: PointerEvent) => {
      downX = e.clientX
      downY = e.clientY
      swiped = false
    }

    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      hoverX = ((e.clientX - rect.left) / rect.width) * 2 - 1
      hoverY = ((e.clientY - rect.top) / rect.height) * 2 - 1
      if (e.buttons === 1 || e.pointerType === 'touch') {
        const dx = e.clientX - downX
        if (Math.abs(dx) > 42 && !swiped) {
          swiped = true
          setFlipped(false)
          playSfx('card-flip')
          setActive((curr) => (curr + (dx < 0 ? 1 : -1) + items.length) % items.length)
        }
      }
    }

    const onUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY)
      if (swiped || dist > 12) return
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)

      for (let i = 0; i < handles.length; i++) {
        const hit = raycaster.intersectObject(handles[i].group, true)
        if (hit.length > 0) {
          if (i === activeRef.current) {
            onSelectRef.current(items[i].card.code)
            playSfx('coin-plus')
            emitFx({ type: 'coin', color: RARITY[items[i].card.rarity].solid })
          } else {
            setFlipped(false)
            playSfx('card-flip')
            setActive(i)
          }
          return
        }
      }
    }

    const onLeave = () => {
      hoverX = 0
      hoverY = 0
    }

    const el = renderer.domElement
    el.style.touchAction = 'pan-y'
    el.style.cursor = 'pointer'
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointerleave', onLeave)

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

      const hoverDecay = 1 - Math.exp(-6.5 * dt)
      smoothHoverX = THREE.MathUtils.lerp(smoothHoverX, hoverX, hoverDecay)
      smoothHoverY = THREE.MathUtils.lerp(smoothHoverY, hoverY, hoverDecay)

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
          const fStiff = 52
          const fDamp = 12.8
          flipVels[i] += ((targetFlip - flipAngles[i]) * fStiff - flipVels[i] * fDamp) * dt
          flipAngles[i] += flipVels[i] * dt
        }

        const flipArcY = Math.sin(Math.min(Math.PI, Math.max(0, flipAngles[i]))) * 0.24
        const flipPushZ = Math.sin(Math.min(Math.PI, Math.max(0, flipAngles[i]))) * 0.28

        handle.selectMesh.visible = isSelected
        const x = d * 2.18
        const z = (isCenter ? 0.72 - absD * 0.9 : -0.45 - absD * 0.78) + flipPushZ
        const floatY = (reduced ? 0 : Math.sin(time * 1.45 + i * 0.9) * (isCenter ? 0.08 : 0.035)) + flipArcY
        const scale = isCenter ? 1.1 - absD * 0.14 : Math.max(0.68, 0.92 - absD * 0.1)

        handle.group.position.set(x, floatY, z)
        handle.group.scale.setScalar(scale)

        const rotY = -d * 0.44 + flipAngles[i] + (isCenter && !reduced ? smoothHoverX * 0.24 + Math.sin(time * 0.75) * 0.065 : 0)
        const rotX = isCenter && !reduced ? smoothHoverY * 0.14 : 0
        handle.group.rotation.set(rotX, rotY, 0)
        handle.group.visible = absD < 3.4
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
      layoutCards(elapsed, dt)
      stageRing.rotation.z = elapsed * 0.35
      outerHalo.rotation.z = -elapsed * 0.22
      sweepLight.position.x = Math.sin(elapsed * 1.5) * 3.1
      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointerleave', onLeave)
      handles.forEach((h) => h.dispose())
      stageRingGeo.dispose()
      stageRingMat.dispose()
      outerHaloGeo.dispose()
      outerHaloMat.dispose()
      renderer.dispose()
    }
  }, [version, items, reduced])

  const current = items[active] ?? items[0]
  if (!current) return null
  const isPicked = selectedCode === current.card.code
  const r = RARITY[current.card.rarity]

  if (webglFailed) {
    return (
      <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((f) => {
          const on = selectedCode === f.card.code
          return (
            <li key={f.card.code}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onSelect(f.card.code)}
                className={`flex min-h-14 w-full flex-col gap-1 rounded-[16px] border p-3 text-left transition-colors ${
                  on
                    ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)] shadow-md'
                    : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <RarityTag rarity={f.card.rarity} />
                  <span className="font-mono text-xs font-extrabold">{f.card.code}</span>
                </div>
                <span className="truncate text-sm font-extrabold">{f.card.name}</span>
                {f.spots.length > 0 && (
                  <span className={`font-mono text-[11px] font-semibold ${on ? 'text-white/90' : 'text-[var(--vc-text-muted)]'}`}>
                    {f.spots.map((s) => `Deck ${s.deck} #${s.position}`).join(', ')}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="vc-card-surface overflow-hidden rounded-[22px]">
      {/* Panggung 3D Three.js berlatar Velvet Crimson */}
      <div className="relative h-72 w-full bg-[radial-gradient(circle_at_50%_42%,#481920_0%,#260B0E_62%,#160507_100%)] sm:h-80">
        <div ref={hostRef} className="size-full" aria-label={`Panggung 3D kartu hadiah utama, sedang menampilkan ${current.card.name}`} />

        <button
          type="button"
          aria-label="Kartu sebelumnya"
          onClick={() => step(-1)}
          className="absolute left-2.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-[12px] border border-[#b8626b] bg-[#230a0d]/90 text-xl font-black text-[#fff3d1] shadow-md transition-colors hover:bg-[#dc4c4c] hover:text-white"
        >
          <span aria-hidden="true">‹</span>
        </button>
        <button
          type="button"
          aria-label="Kartu berikutnya"
          onClick={() => step(1)}
          className="absolute right-2.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-[12px] border border-[#b8626b] bg-[#230a0d]/90 text-xl font-black text-[#fff3d1] shadow-md transition-colors hover:bg-[#dc4c4c] hover:text-white"
        >
          <span aria-hidden="true">›</span>
        </button>

        <span className="pointer-events-none absolute left-3 top-2.5 rounded-[9px] border border-[#843e46] bg-[#230a0d]/85 px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#fff3d1]">
          {active + 1} / {items.length}
        </span>

        <div className="absolute right-2.5 top-2 flex items-center gap-1.5">
          {isPicked && (
            <span className="pointer-events-none rounded-[9px] bg-[#fff3d1] px-2.5 py-1.5 text-[11px] font-extrabold text-[#230a0d]">
              DIINCAR
            </span>
          )}
          <button
            type="button"
            aria-pressed={flipped}
            onClick={() => {
              playSfx('card-flip')
              setFlipped((f) => !f)
            }}
            className="flex min-h-11 items-center rounded-[11px] border border-[#b8626b] bg-[#230a0d]/90 px-3 text-xs font-extrabold text-[#fff3d1] shadow-md transition-transform hover:bg-[#dc4c4c] hover:text-white active:scale-95"
          >
            {flipped ? 'Lihat depan' : 'Balik kartu'}
          </button>
        </div>

        {onReplayIntro && (
          <button
            type="button"
            onClick={onReplayIntro}
            className="absolute bottom-2.5 left-3 flex min-h-11 items-center rounded-[11px] border border-[#f59e0b]/60 bg-[#230a0d]/85 px-3 text-xs font-extrabold text-[#fff3d1] backdrop-blur-xs transition-colors hover:bg-[#fff3d1] hover:text-[#230a0d]"
          >
            Putar intro 3D
          </button>
        )}
      </div>

      {/* Info kartu terpilih + tombol incar langsung */}
      <div className="border-t border-[var(--vc-border)] bg-[var(--vc-card)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <RarityTag rarity={current.card.rarity} />
              <span className="font-mono text-xs font-extrabold text-[var(--vc-text-muted)]">{current.card.code}</span>
            </div>
            <div className="vc-font-display mt-1 truncate text-lg font-bold leading-tight text-[var(--vc-text)]">{current.card.name}</div>
            {current.spots.length > 0 && (
              <div className="mt-0.5 font-mono text-xs font-bold text-[var(--vc-text-muted)]">
                {current.spots.map((s) => `Deck ${s.deck} • #${String(s.position).padStart(3, '0')}`).join(', ')}
              </div>
            )}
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
            {isPicked ? 'Sedang diincar ★' : 'Incar kartu ini'}
          </button>
        </div>

        {/* Pemilih cepat kartu hadiah di bawah panggung 3D */}
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Pilih kartu hadiah utama">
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
                  setActive(i)
                }}
                className={`min-h-11 shrink-0 rounded-[11px] border px-3 text-xs font-extrabold transition-colors ${
                  on
                    ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                    : targeted
                      ? 'border-[var(--vc-border-strong)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)]'
                      : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
                }`}
              >
                {targeted ? '★ ' : ''}
                {f.card.name}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
