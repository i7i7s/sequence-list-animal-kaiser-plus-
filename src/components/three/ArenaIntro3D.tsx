import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Volume2, VolumeX } from 'lucide-react'
import { rareCardArt } from '@/lib/art'
import { RARITY } from '@/lib/look'
import { isIntroAudioPlaying, playIntroAudio, stopIntroAudio, useSoundEnabled } from '@/lib/sound'
import type { VersionId } from '@/lib/version'
import { createArcadeCardMesh, rarityAccentHex, type ArcadeCardHandle } from '@/lib/three/cardTexture'
import { useReducedMotionPref } from '@/lib/three/fxBus'
import type { FeaturedPrize } from './PrizeCarousel3D'

interface Props {
  version: VersionId
  versionLabel: string
  items: readonly FeaturedPrize[]
  onDone: () => void
}

const TOTAL_DURATION = 5.5
const SHOT_1_END = 1.5
const SHOT_2_END = 2.85
const SHOT_3_END = 4.15
const FADE_START = 4.95

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3)

/** Buat tekstur lantai arena sirkular berdiameter besar dengan sektor DECK A, B, C, D dan cincin emas. */
function createArenaFloorTexture(): THREE.CanvasTexture {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const cx = size / 2
  const cy = size / 2

  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5)
  bg.addColorStop(0, '#2c251c')
  bg.addColorStop(0.42, '#1d1915')
  bg.addColorStop(0.82, '#141210')
  bg.addColorStop(1, '#0c0b0a')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, size, size)

  // Grid konsentris dan cincin emas
  const rings = [110, 195, 290, 390, 465, 495]
  rings.forEach((r, idx) => {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(250, 204, 21, 0.55)' : 'rgba(250, 204, 21, 0.2)'
    ctx.lineWidth = idx === 4 ? 10 : idx === 1 ? 6 : 3
    ctx.stroke()
  })

  // Garis pemisah 4 sektor Deck A, B, C, D
  ctx.save()
  ctx.translate(cx, cy)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * 115, Math.sin(a) * 115)
    ctx.lineTo(Math.cos(a) * 490, Math.sin(a) * 490)
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)'
    ctx.lineWidth = 4
    ctx.stroke()
  }

  // Label sektor DECK A, B, C, D pada lantai arena
  const labels = ['DECK A', 'DECK B', 'DECK C', 'DECK D']
  labels.forEach((label, i) => {
    const angle = (i * Math.PI) / 2 + Math.PI / 4
    ctx.save()
    ctx.rotate(angle)
    ctx.fillStyle = 'rgba(250, 204, 21, 0.88)'
    ctx.font = '900 44px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 0, -342)
    ctx.restore()
  })

  // Emblem segi delapan di pusat lantai
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8
    const px = Math.cos(a) * 92
    const py = Math.sin(a) * 92
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.strokeStyle = '#facc15'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.restore()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Buat papan tekstur menyala pada masing-masing pilar Deck A sampai D. */
function createPillarBadgeTexture(deck: string, colorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 512
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#181512'
  ctx.fillRect(0, 0, 256, 512)

  ctx.strokeStyle = '#facc15'
  ctx.lineWidth = 10
  ctx.strokeRect(10, 10, 236, 492)

  ctx.fillStyle = colorHex
  ctx.fillRect(22, 26, 212, 34)
  ctx.fillRect(22, 452, 212, 34)

  ctx.fillStyle = '#facc15'
  ctx.font = '900 34px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('DECK', 128, 170)

  ctx.fillStyle = '#ffffff'
  ctx.font = '900 170px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillText(deck, 128, 305)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Intro sinematik Arena Animal Kaiser 3D (Three.js WebGL real-time, 4 shot berurutan, ~5,2 detik):
 * Shot 1: Sorot dari atas arena ke bawah melihat seluruh sektor Deck A-D dan lingkaran punggung kartu.
 * Shot 2: Sapuan kamera rendah melewati pilar deck saat kartu terangkat dan membalik bergelombang 180°.
 * Shot 3: Close-up orbit kartu paling langka di versi aktif (Siegfried / Special Ops Leo).
 * Shot 4: Kamera meluncur masuk ke lengkungan panggung pilih kartu Beranda lalu memudar halus.
 */
export function ArenaIntro3D({ version, versionLabel, items, onDone }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionPref()
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  const [shotIdx, setShotIdx] = useState<1 | 2 | 3 | 4>(1)
  const [soundOn, toggleSound] = useSoundEnabled()
  const [audioBlocked, setAudioBlocked] = useState(false)
  const elapsedRef = useRef(0)
  const hero = items[0]

  const closeIntro = () => {
    stopIntroAudio()
    onDoneRef.current()
  }

  useEffect(() => {
    if (reduced || items.length === 0) {
      onDoneRef.current()
      return
    }
    let cancelled = false
    if (soundOn && !isIntroAudioPlaying()) {
      void playIntroAudio(0).then((ok) => {
        if (!cancelled && !ok) setAudioBlocked(true)
      })
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeIntro()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelled = true
      stopIntroAudio()
      window.removeEventListener('keydown', onKey)
    }
  }, [reduced, items.length])

  useEffect(() => {
    const host = hostRef.current
    if (!host || reduced || items.length === 0) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    } catch {
      onDoneRef.current()
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setClearColor(0x14110e, 1)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    host.innerHTML = ''
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x14110e, 0.022)

    const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 90)
    const lookTarget = new THREE.Vector3(0, 0, 0)

    // Pencahayaan arena: ambient hangat, key top-down, rim emas, dan highlight kartu hero
    const heroAccent = rarityAccentHex(items[0].card.rarity)
    scene.add(new THREE.AmbientLight(0xfffbeb, 1.1))

    const topKey = new THREE.DirectionalLight(0xfff7d6, 2.0)
    topKey.position.set(4, 15, 6)
    scene.add(topKey)

    const heroSpot = new THREE.PointLight(heroAccent, 18, 22)
    heroSpot.position.set(0, 4.8, 2.2)
    scene.add(heroSpot)

    const sheenLight = new THREE.PointLight(0xffffff, 8.5, 16)
    sheenLight.position.set(2.5, 1.5, 4.5)
    scene.add(sheenLight)

    const disposables: { dispose: () => void }[] = []

    // 1. Lantai Arena sirkular
    const floorTex = createArenaFloorTexture()
    disposables.push(floorTex)
    const floorGeo = new THREE.CylinderGeometry(14.0, 14.8, 0.45, 64)
    const floorTopMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.35 })
    const floorSideMat = new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.5, metalness: 0.6 })
    disposables.push(floorGeo, floorTopMat, floorSideMat)
    const floorMesh = new THREE.Mesh(floorGeo, [floorSideMat, floorTopMat, floorSideMat])
    floorMesh.position.y = -2.2
    scene.add(floorMesh)

    // 2. Pedestal tengah + 2 cincin emas berputar
    const pedGeo = new THREE.CylinderGeometry(2.65, 3.2, 0.3, 32)
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.35, metalness: 0.72 })
    disposables.push(pedGeo, pedMat)
    const pedestal = new THREE.Mesh(pedGeo, pedMat)
    pedestal.position.y = -1.92
    scene.add(pedestal)

    const innerRingGeo = new THREE.TorusGeometry(3.85, 0.055, 12, 72)
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.65,
      metalness: 0.85,
      roughness: 0.2,
    })
    disposables.push(innerRingGeo, innerRingMat)
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat)
    innerRing.rotation.x = Math.PI / 2
    innerRing.position.y = -1.86
    scene.add(innerRing)

    const outerRingGeo = new THREE.TorusGeometry(7.5, 0.065, 12, 84)
    const outerRingMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.52 })
    disposables.push(outerRingGeo, outerRingMat)
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat)
    outerRing.rotation.x = Math.PI / 2
    outerRing.position.y = -1.9
    scene.add(outerRing)

    // Cincin aura khusus untuk Shot 3 close-up kartu paling langka
    const heroHaloGeo = new THREE.TorusGeometry(1.9, 0.045, 14, 64)
    const heroHaloMat = new THREE.MeshStandardMaterial({
      color: heroAccent,
      emissive: heroAccent,
      emissiveIntensity: 0.75,
      metalness: 0.8,
      roughness: 0.2,
      transparent: true,
      opacity: 0,
    })
    disposables.push(heroHaloGeo, heroHaloMat)
    const heroHalo = new THREE.Mesh(heroHaloGeo, heroHaloMat)
    heroHalo.position.set(0, 0.9, 0.6)
    scene.add(heroHalo)

    // 3. 4 Pilar Monolit DECK A, B, C, D + sorot lampu volumetrik ke tengah
    const pillarDefs = [
      { deck: 'A', angle: Math.PI * 0.25, color: '#eab308' },
      { deck: 'B', angle: Math.PI * 0.75, color: '#0ea5e9' },
      { deck: 'C', angle: Math.PI * 1.25, color: '#ef4444' },
      { deck: 'D', angle: Math.PI * 1.75, color: '#f59e0b' },
    ] as const

    const pillarBodyGeo = new THREE.BoxGeometry(1.55, 7.6, 0.85)
    const pillarDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, metalness: 0.7, roughness: 0.35 })
    const beaconGeo = new THREE.OctahedronGeometry(0.42, 0)
    const beamGeo = new THREE.ConeGeometry(3.1, 13.8, 24, 1, true)
    disposables.push(pillarBodyGeo, pillarDarkMat, beaconGeo, beamGeo)

    const beacons: THREE.Mesh[] = []
    pillarDefs.forEach(({ deck, angle, color }) => {
      const r = 9.2
      const px = Math.cos(angle) * r
      const pz = Math.sin(angle) * r

      const badgeTex = createPillarBadgeTexture(deck, color)
      const badgeMat = new THREE.MeshStandardMaterial({
        map: badgeTex,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.22,
        roughness: 0.35,
        metalness: 0.3,
      })
      disposables.push(badgeTex, badgeMat)

      const pillar = new THREE.Mesh(pillarBodyGeo, [pillarDarkMat, pillarDarkMat, pillarDarkMat, pillarDarkMat, badgeMat, badgeMat])
      pillar.position.set(px, 1.55, pz)
      pillar.lookAt(0, 1.55, 0)
      scene.add(pillar)

      const beaconMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.9,
        metalness: 0.6,
        roughness: 0.2,
      })
      disposables.push(beaconMat)
      const beacon = new THREE.Mesh(beaconGeo, beaconMat)
      beacon.position.set(px, 5.95, pz)
      scene.add(beacon)
      beacons.push(beacon)

      // Sorot lampu transparan miring menuju pusat arena
      const beamMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: 0.085,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
      disposables.push(beamMat)
      const beam = new THREE.Mesh(beamGeo, beamMat)
      beam.position.set(px * 0.52, 2.5, pz * 0.52)
      beam.lookAt(0, -1.6, 0)
      beam.rotateX(-Math.PI / 2)
      scene.add(beam)
    })

    // 4. Dinding rusuk koloseum luar agar sapuan kamera punya paralaks dalam
    const ribGeo = new THREE.BoxGeometry(0.45, 9.5, 1.4)
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x161412, metalness: 0.55, roughness: 0.5 })
    disposables.push(ribGeo, ribMat)
    const ribs = new THREE.InstancedMesh(ribGeo, ribMat, 16)
    const ribDummy = new THREE.Object3D()
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      ribDummy.position.set(Math.cos(a) * 14.3, 2.2, Math.sin(a) * 14.3)
      ribDummy.lookAt(0, 2.2, 0)
      ribDummy.updateMatrix()
      ribs.setMatrixAt(i, ribDummy.matrix)
    }
    scene.add(ribs)

    // 5. Partikel debu emas melayang di udara arena
    const PARTICLE_COUNT = 160
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3)
    const particleSeeds = Array.from({ length: PARTICLE_COUNT }, () => ({
      r: 1.5 + Math.random() * 11.5,
      a: Math.random() * Math.PI * 2,
      y: -1.8 + Math.random() * 9.5,
      speed: 0.35 + Math.random() * 0.9,
    }))
    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3))
    const particleMat = new THREE.PointsMaterial({
      color: 0xfde047,
      size: 0.14,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    disposables.push(particleGeo, particleMat)
    const embers = new THREE.Points(particleGeo, particleMat)
    scene.add(embers)

    // 6. Seluruh kartu hadiah utama 3D (berbagi cache tekstur depan + punggung asli AK+)
    const handles: ArcadeCardHandle[] = items.map((item) => {
      const url = rareCardArt(version, item.card.code, item.card.rarity)
      const h = createArcadeCardMesh(item.card, url)
      scene.add(h.group)
      return h
    })

    let isPortrait = false
    const resize = () => {
      const w = host.clientWidth || window.innerWidth || 360
      const h = host.clientHeight || window.innerHeight || 640
      camera.aspect = w / h
      isPortrait = w / h < 0.85
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    const len = items.length
    const shortestDelta = (idx: number) => {
      let d = idx
      if (d > len / 2) d -= len
      return d
    }

    let raf = 0
    let doneCalled = false
    let currentShot: 1 | 2 | 3 | 4 = 1
    const startMs = performance.now()

    const animate = (now: number) => {
      const t = (now - startMs) / 1000
      elapsedRef.current = t
      if (t >= TOTAL_DURATION) {
        if (!doneCalled) {
          doneCalled = true
          stopIntroAudio()
          onDoneRef.current()
        }
        return
      }
      raf = requestAnimationFrame(animate)

      // Update status shot untuk label HUD
      const nextShot: 1 | 2 | 3 | 4 = t < SHOT_1_END ? 1 : t < SHOT_2_END ? 2 : t < SHOT_3_END ? 3 : 4
      if (nextShot !== currentShot) {
        currentShot = nextShot
        setShotIdx(nextShot)
      }

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${clamp01(t / TOTAL_DURATION)})`
      }
      if (overlayRef.current) {
        const fade = t >= FADE_START ? 1 - smoothstep(FADE_START, TOTAL_DURATION, t) : 1
        overlayRef.current.style.opacity = String(fade)
      }

      // Gerakkan cincin lantai, beacon pilar, dan debu emas
      innerRing.rotation.z = t * 0.45
      outerRing.rotation.z = -t * 0.25
      beacons.forEach((b, i) => {
        b.rotation.y = t * 1.4 + i
        b.position.y = 5.95 + Math.sin(t * 2.4 + i) * 0.18
      })

      const posAttr = particleGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const s = particleSeeds[i]
        const ang = s.a + t * 0.18 * s.speed
        const py = ((s.y + t * 0.65 * s.speed + 1.8) % 9.5) - 1.8
        posAttr.setXYZ(i, Math.cos(ang) * s.r, py, Math.sin(ang) * s.r)
      }
      posAttr.needsUpdate = true

      // Posisi dan rotasi seluruh kartu berdasarkan fase shot
      const diveBlend = smoothstep(SHOT_3_END, 4.85, t)
      const heroBlend = smoothstep(SHOT_2_END - 0.12, SHOT_2_END + 0.35, t) * (1 - smoothstep(SHOT_3_END, SHOT_3_END + 0.55, t))

      // Cincin aura kartu paling langka menyala di Shot 3
      heroHaloMat.opacity = heroBlend * 0.85
      heroHalo.scale.setScalar(0.75 + heroBlend * 0.32)
      heroHalo.rotation.z = t * 1.1

      for (let i = 0; i < len; i++) {
        const handle = handles[i]
        // Formasi lingkaran arena (Shot 1 & 2)
        const circleAngle = (i / len) * Math.PI * 2 + Math.PI * 0.5 + t * 0.22
        const circleRadius = 4.15
        const cx = Math.cos(circleAngle) * circleRadius
        const cz = Math.sin(circleAngle) * circleRadius

        // Angkat dan balik kartu bergelombang 180° dari punggung asli ke depan di Shot 2
        const flipStart = SHOT_1_END + 0.12 + i * 0.085
        const flipProgress = easeOutCubic((t - flipStart) / 0.58)
        const baseY = -0.35 + flipProgress * 1.05 + Math.sin(t * 2.2 + i) * 0.08
        // Saat Shot 1 menghadap punggung (+PI), berputar ke depan (0) di Shot 2
        const circleFacing = Math.atan2(cx, cz) + Math.PI * (1 - flipProgress)

        // Formasi panggung pilih kartu (Shot 4, sejajar dengan PrizeCarousel3D)
        const d = shortestDelta(i)
        const absD = Math.abs(d)
        const carouselX = d * 2.18
        const carouselZ = i === 0 ? 0.72 : -0.45 - absD * 0.78
        const carouselY = Math.sin(t * 2.1 + i * 0.9) * (i === 0 ? 0.09 : 0.04)
        const carouselRotY = -d * 0.44
        const carouselScale = i === 0 ? 1.1 : Math.max(0.68, 0.92 - absD * 0.1)

        // Campur dari lingkaran arena ke lengkungan pilih kartu
        let px = THREE.MathUtils.lerp(cx, carouselX, diveBlend)
        let py = THREE.MathUtils.lerp(baseY, carouselY, diveBlend)
        let pz = THREE.MathUtils.lerp(cz, carouselZ, diveBlend)
        let rotY = THREE.MathUtils.lerp(circleFacing, carouselRotY, diveBlend)
        let rotX = THREE.MathUtils.lerp((1 - flipProgress) * -0.42, 0, diveBlend)
        let scale = THREE.MathUtils.lerp(0.95, carouselScale, diveBlend)

        // Shot 3: Kartu paling langka (#0) naik ke sorotan utama
        if (heroBlend > 0.001) {
          if (i === 0) {
            px = THREE.MathUtils.lerp(px, 0, heroBlend)
            py = THREE.MathUtils.lerp(py, 0.92 + Math.sin(t * 2.4) * 0.07, heroBlend)
            pz = THREE.MathUtils.lerp(pz, 1.45, heroBlend)
            rotY = THREE.MathUtils.lerp(rotY, Math.sin((t - SHOT_2_END) * 1.6) * 0.28, heroBlend)
            rotX = THREE.MathUtils.lerp(0, -0.04, heroBlend)
            scale = THREE.MathUtils.lerp(scale, 1.18, heroBlend)
          } else {
            // Kartu lain mundur melingkar di latar belakang dengan indah
            const bgAngle = (i / (len - 1)) * Math.PI * 2 + t * 0.3
            px = THREE.MathUtils.lerp(px, Math.cos(bgAngle) * 5.6, heroBlend)
            pz = THREE.MathUtils.lerp(pz, Math.sin(bgAngle) * 3.8 - 2.4, heroBlend)
            scale = THREE.MathUtils.lerp(scale, 0.82, heroBlend)
          }
        }

        handle.group.position.set(px, py, pz)
        handle.group.rotation.set(rotX, rotY, 0)
        handle.group.scale.setScalar(scale)
      }

      // Koreografi 4 Shot Kamera Three.js
      const portraitZ = isPortrait ? 1.55 : 0
      if (t < SHOT_1_END) {
        // Shot 1: Top-down aerial orbit dari langit arena
        const u = smoothstep(0, SHOT_1_END, t)
        const angle = -0.35 + u * 0.62
        const rad = THREE.MathUtils.lerp(9.6, 10.2, u) + portraitZ
        camera.position.set(Math.sin(angle) * rad, THREE.MathUtils.lerp(16.8, 10.6, u), Math.cos(angle) * rad)
        lookTarget.set(0, -0.7, 0)
        camera.fov = THREE.MathUtils.lerp(50, 44, u)
      } else if (t < SHOT_2_END) {
        // Shot 2: Hard cut ke sapuan sudut rendah menyusuri pilar Deck A-D
        const u = smoothstep(SHOT_1_END, SHOT_2_END, t)
        const angle = THREE.MathUtils.lerp(0.95, -0.58, u)
        const rad = THREE.MathUtils.lerp(10.8, 8.8, u) + portraitZ
        camera.position.set(Math.sin(angle) * rad, THREE.MathUtils.lerp(0.28, 1.65, u), Math.cos(angle) * rad)
        lookTarget.set(0, 0.65, 0)
        camera.fov = 42
      } else if (t < SHOT_3_END) {
        // Shot 3: Hero close-up orbit pada kartu paling langka
        const u = smoothstep(SHOT_2_END, SHOT_3_END, t)
        const angle = THREE.MathUtils.lerp(-0.46, 0.36, u)
        const rad = 3.65 + (isPortrait ? 1.25 : 0)
        camera.position.set(Math.sin(angle) * rad, THREE.MathUtils.lerp(1.25, 0.88, u), 1.45 + Math.cos(angle) * rad)
        lookTarget.set(0, 0.9, 1.45)
        camera.fov = 36
      } else {
        // Shot 4: Meluncur masuk ke lengkungan panggung pilih kartu Beranda
        const u = smoothstep(SHOT_3_END, TOTAL_DURATION, t)
        camera.position.set(
          THREE.MathUtils.lerp(1.2, 0, u),
          THREE.MathUtils.lerp(0.85, 0.25, u),
          THREE.MathUtils.lerp(7.6 + portraitZ, 6.2 + (isPortrait ? 0.5 : 0), u),
        )
        lookTarget.set(0, THREE.MathUtils.lerp(0.55, 0, u), 0)
        camera.fov = THREE.MathUtils.lerp(40, 38, u)
      }

      camera.updateProjectionMatrix()
      camera.lookAt(lookTarget)

      // Sapuan cahaya kilau melintasi kartu
      sheenLight.position.set(Math.sin(t * 2.2) * 3.8, 1.4 + Math.cos(t * 1.5) * 1.1, 4.2)

      renderer.render(scene, camera)
    }

    raf = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      handles.forEach((h) => h.dispose())
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
    }
  }, [version, items, reduced])

  if (reduced || !hero) return null

  const shotCopy =
    shotIdx === 1
      ? 'ARENA DECK A · B · C · D'
      : shotIdx === 2
        ? 'MEMBUKA KARTU HADIAH UTAMA'
        : shotIdx === 3
          ? `${RARITY[hero.card.rarity].label.toUpperCase()} · ${hero.card.name.toUpperCase()}`
          : 'MASUK ARENA PILIH KARTU'

  return (
    <div
      ref={overlayRef}
      role="region"
      aria-label={`Intro arena 3D Animal Kaiser Plus+ ${versionLabel}`}
      className="fixed inset-0 z-50 bg-[#14110e]"
    >
      <div ref={hostRef} className="size-full" />

      {/* Header tipis di atas arena 3D + tombol Lewati */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-4 pt-[max(1rem,env(safe-area-inset-top))] md:p-6">
        <div className="rounded-lg border border-arena/40 bg-black/65 px-3 py-1.5 backdrop-blur-xs">
          <div className="font-mono text-[11px] font-black tracking-widest text-arena">ANIMAL KAISER PLUS+</div>
          <div className="text-xs font-bold text-white/90">{versionLabel} · Arena 3D</div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            aria-label={soundOn && !audioBlocked ? 'Matikan suara' : 'Nyalakan suara intro'}
            onClick={() => {
              if (audioBlocked && soundOn) {
                setAudioBlocked(false)
                void playIntroAudio(elapsedRef.current)
              } else {
                const next = !soundOn
                toggleSound()
                setAudioBlocked(false)
                if (next) void playIntroAudio(elapsedRef.current)
              }
            }}
            className="flex h-11 items-center gap-1.5 rounded-xl border-2 border-arena/60 bg-black/75 px-3 text-xs font-black text-arena backdrop-blur-xs transition-transform active:scale-95"
          >
            {soundOn && !audioBlocked ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
            <span>{audioBlocked && soundOn ? 'Nyalakan suara' : soundOn ? 'Suara aktif' : 'Senyap'}</span>
          </button>

          <button
            type="button"
            onClick={closeIntro}
            className="flex h-11 min-w-24 items-center justify-center rounded-xl border-2 border-ink bg-arena px-4 text-sm font-black text-ink shadow-[3px_3px_0_#161412] transition-transform active:scale-95"
          >
            Lewati
          </button>
        </div>
      </div>

      {/* Keterangan shot di bawah + bilah progres */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="font-mono text-[11px] font-black tracking-widest text-arena">SHOT {shotIdx} / 4</div>
              <div className="mt-0.5 text-base font-black tracking-wide text-white drop-shadow sm:text-xl">{shotCopy}</div>
            </div>
            <span className="hidden font-mono text-xs font-bold text-stone-300 sm:inline">Tekan Esc atau Lewati untuk langsung masuk</span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
            <div ref={barRef} className="h-full w-full origin-left rounded-full bg-arena" style={{ transform: 'scaleX(0)' }} />
          </div>
        </div>
      </div>
    </div>
  )
}
