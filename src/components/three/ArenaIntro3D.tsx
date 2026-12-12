import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Volume2, VolumeX } from 'lucide-react'
import { rareCardArt } from '@/lib/art'
import { RARITY } from '@/lib/look'
import { isIntroAudioPlaying, playIntroAudio, playSfx, stopIntroAudio, useSoundEnabled } from '@/lib/sound'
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

/**
 * Tempo sinematik 8,8 detik yang tenang dan mengalir tanpa potongan mendadak:
 * 0,0 - 2,4 dtk : Kamera meluncur turun pelan dari langit arena melihat seluruh koloseum & punggung kartu.
 * 2,4 - 5,0 dtk : Orbit rendah menyusuri 4 pilar Deck A-D sambil kartu terangkat & membalik 180° bergelombang.
 * 5,0 - 7,1 dtk : Melambat halus mendekati kartu paling langka (Siegfried / Special Ops Leo) dengan jeda megah.
 * 7,1 - 8,8 dtk : Mengalir mulus mundur ke lengkungan panggung pilih kartu Beranda lalu memudar halus.
 */
const TOTAL_DURATION = 8.8
const PHASE_1_END = 2.4
const PHASE_2_END = 5.0
const PHASE_3_END = 7.1
const FADE_IN_END = 0.55
const FADE_OUT_START = 8.05

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}
const smootherstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * t * (t * (t * 6 - 15) + 10)
}
const easeInOutQuart = (x: number) => {
  const t = clamp01(x)
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2
}
/** Interpolasi sudut terpendek agar kartu tidak pernah berputar balik secara mendadak. */
const lerpAngle = (a: number, b: number, t: number) => {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  return a + diff * t
}
/** Redaman eksponensial bebas frame-rate untuk gerak kamera dan objek yang terasa berbobot. */
const damp = (current: number, target: number, lambda: number, dt: number) =>
  THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt))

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

  const rings = [110, 195, 290, 390, 465, 495]
  rings.forEach((r, idx) => {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(250, 204, 21, 0.55)' : 'rgba(250, 204, 21, 0.2)'
    ctx.lineWidth = idx === 4 ? 10 : idx === 1 ? 6 : 3
    ctx.stroke()
  })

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
 * Intro sinematik Arena Animal Kaiser 3D (Three.js WebGL real-time, jalur kamera kurva mulus tanpa patah).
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
    scene.fog = new THREE.FogExp2(0x14110e, 0.02)

    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 95)

    // Pencahayaan hangat khas arena arcade
    const heroAccent = rarityAccentHex(items[0].card.rarity)
    scene.add(new THREE.AmbientLight(0xfffbeb, 1.15))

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

    // 2. Pedestal tengah + 2 cincin emas berputar pelan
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

    // Cincin aura kartu paling langka di fase close-up
    const heroHaloGeo = new THREE.TorusGeometry(1.92, 0.042, 14, 72)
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
    heroHalo.position.set(0, 0.9, 0.65)
    scene.add(heroHalo)

    // 3. 4 Pilar Monolit DECK A, B, C, D + sorot lampu volumetrik menyebar ke lantai tengah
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

      const beamMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: 0.08,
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

    // 4. Dinding rusuk koloseum luar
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

    // 5. Partikel debu emas melayang lambat
    const PARTICLE_COUNT = 160
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3)
    const particleSeeds = Array.from({ length: PARTICLE_COUNT }, () => ({
      r: 1.5 + Math.random() * 11.5,
      a: Math.random() * Math.PI * 2,
      y: -1.8 + Math.random() * 9.5,
      speed: 0.22 + Math.random() * 0.55,
    }))
    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3))
    const particleMat = new THREE.PointsMaterial({
      color: 0xfde047,
      size: 0.14,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    disposables.push(particleGeo, particleMat)
    const embers = new THREE.Points(particleGeo, particleMat)
    scene.add(embers)

    // 6. Seluruh kartu hadiah utama 3D
    const handles: ArcadeCardHandle[] = items.map((item) => {
      const url = rareCardArt(version, item.card.code, item.card.rarity)
      const h = createArcadeCardMesh(item.card, url)
      scene.add(h.group)
      return h
    })

    // 7. Jalur kurva kamera 3D tunggal yang berkesinambungan (CatmullRomCurve3) — tanpa lompatan patah!
    const buildCameraPaths = (portrait: boolean) => {
      const pZ = portrait ? 1.55 : 0
      const posCurve = new THREE.CatmullRomCurve3(
        [
          // 0.0: Langit tinggi arena (Shot 1 mulai)
          new THREE.Vector3(-4.2, 18.2, 9.8 + pZ),
          // 0.15: Menukik melengkung melihat seluruh lantai Deck A-D
          new THREE.Vector3(3.8, 12.4, 10.6 + pZ),
          // 0.30: Turun mulus ke bibir arena (masuk Shot 2 tanpa hard cut!)
          new THREE.Vector3(9.4, 2.2, 6.2 + pZ),
          // 0.45: Meluncur rendah melewati pilar deck saat kartu membalik bergelombang
          new THREE.Vector3(4.2, 0.9, 9.2 + pZ),
          // 0.58: Mengayun ke depan-kiri mendekati pusat arena
          new THREE.Vector3(-2.6, 1.35, 5.5 + pZ),
          // 0.72: Close-up tenang mengorbit pelan di depan kartu paling langka (Shot 3)
          new THREE.Vector3(1.15, 0.98, 5.15 + (portrait ? 1.15 : 0)),
          // 0.86: Mundur anggun sambil meluruskan sudut pandang
          new THREE.Vector3(0.45, 0.55, 6.45 + (portrait ? 0.65 : 0)),
          // 1.00: Mendarat tepat sejajar panggung pilih kartu Beranda (Shot 4 selesai)
          new THREE.Vector3(0, 0.25, 6.2 + (portrait ? 0.5 : 0)),
        ],
        false,
        'catmullrom',
        0.5,
      )

      const lookCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0, -1.2, 0),
          new THREE.Vector3(0, -0.5, 0),
          new THREE.Vector3(0, 0.35, 0),
          new THREE.Vector3(0, 0.65, 0),
          new THREE.Vector3(0, 0.88, 1.1),
          new THREE.Vector3(0, 0.92, 1.45),
          new THREE.Vector3(0, 0.35, 0.45),
          new THREE.Vector3(0, 0, 0),
        ],
        false,
        'catmullrom',
        0.5,
      )
      return { posCurve, lookCurve }
    }

    let isPortrait = false
    let curves = buildCameraPaths(false)
    const resize = () => {
      const w = host.clientWidth || window.innerWidth || 360
      const h = host.clientHeight || window.innerHeight || 640
      camera.aspect = w / h
      const nextPortrait = w / h < 0.85
      if (nextPortrait !== isPortrait) {
        isPortrait = nextPortrait
        curves = buildCameraPaths(isPortrait)
      }
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    // Inisialisasi posisi kamera halus di titik 0
    const smoothCamPos = curves.posCurve.getPointAt(0)
    const smoothLookAt = curves.lookCurve.getPointAt(0)
    const desiredCamPos = new THREE.Vector3()
    const desiredLookAt = new THREE.Vector3()
    camera.position.copy(smoothCamPos)
    camera.lookAt(smoothLookAt)
    let smoothFov = 48

    const len = items.length
    const shortestDelta = (idx: number) => {
      let d = idx
      if (d > len / 2) d -= len
      return d
    }

    // Status halus tiap kartu (agar transisi antar fase benar-benar bebas sentakan)
    const cardState = items.map((_, i) => {
      const a = (i / len) * Math.PI * 2 + Math.PI * 0.5
      const cx = Math.cos(a) * 4.2
      const cz = Math.sin(a) * 4.2
      return {
        x: cx,
        y: -0.4,
        z: cz,
        rotX: -0.42,
        rotY: Math.atan2(cx, cz) + Math.PI,
        scale: 0.95,
      }
    })

    let raf = 0
    let doneCalled = false
    let heroChimePlayed = false
    let currentShot: 1 | 2 | 3 | 4 = 1
    let lastNow = performance.now()
    const startMs = lastNow

    const animate = (now: number) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05)
      lastNow = now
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

      const nextShot: 1 | 2 | 3 | 4 = t < PHASE_1_END ? 1 : t < PHASE_2_END ? 2 : t < PHASE_3_END ? 3 : 4
      if (nextShot !== currentShot) {
        currentShot = nextShot
        setShotIdx(nextShot)
      }

      // Tambah bunyi kilau halus saat kartu paling langka naik ke sorotan utama di detik 5,05
      if (!heroChimePlayed && t >= PHASE_2_END + 0.05) {
        heroChimePlayed = true
        playSfx('deck-lock')
      }

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${clamp01(t / TOTAL_DURATION)})`
      }
      if (overlayRef.current) {
        const fadeIn = smoothstep(0, FADE_IN_END, t)
        const fadeOut = t >= FADE_OUT_START ? 1 - smootherstep(FADE_OUT_START, TOTAL_DURATION, t) : 1
        overlayRef.current.style.opacity = String(fadeIn * fadeOut)
      }

      // Gerakan pelan lantai arena, beacon, dan debu emas
      innerRing.rotation.z = t * 0.28
      outerRing.rotation.z = -t * 0.16
      beacons.forEach((b, i) => {
        b.rotation.y = t * 0.9 + i
        b.position.y = 5.95 + Math.sin(t * 1.6 + i) * 0.15
      })

      const posAttr = particleGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const s = particleSeeds[i]
        const ang = s.a + t * 0.12 * s.speed
        const py = ((s.y + t * 0.42 * s.speed + 1.8) % 9.5) - 1.8
        posAttr.setXYZ(i, Math.cos(ang) * s.r, py, Math.sin(ang) * s.r)
      }
      posAttr.needsUpdate = true

      // Campuran lembut antar fase untuk posisi kartu
      const heroBlend = smootherstep(PHASE_2_END - 0.55, PHASE_2_END + 0.75, t) * (1 - smootherstep(PHASE_3_END - 0.1, PHASE_3_END + 0.9, t))
      const diveBlend = smootherstep(PHASE_3_END - 0.15, TOTAL_DURATION - 0.65, t)

      heroHaloMat.opacity = heroBlend * 0.85
      heroHalo.scale.setScalar(0.76 + heroBlend * 0.3)
      heroHalo.rotation.z = t * 0.65

      for (let i = 0; i < len; i++) {
        const handle = handles[i]
        const st = cardState[i]

        // Formasi lingkaran arena berputar sangat pelan dan anggun
        const circleAngle = (i / len) * Math.PI * 2 + Math.PI * 0.5 + t * 0.14
        const circleRadius = 4.2
        const cx = Math.cos(circleAngle) * circleRadius
        const cz = Math.sin(circleAngle) * circleRadius

        // Gelombang balik 180° yang lebih santai (~0,95 detik per kartu) dengan gerakan angkat yang terasa berbobot
        const flipStart = PHASE_1_END + 0.05 + i * 0.18
        const flipRaw = clamp01((t - flipStart) / 0.95)
        const flipProgress = easeInOutQuart(flipRaw)
        const flipLiftArc = Math.sin(flipProgress * Math.PI) * 0.35
        const baseY = -0.35 + flipProgress * 1.05 + flipLiftArc + Math.sin(t * 1.6 + i * 0.8) * 0.07
        const circleFacing = Math.atan2(cx, cz) + Math.PI * (1 - flipProgress)

        // Formasi panggung pilih kartu (sejajar persis dengan PrizeCarousel3D)
        const d = shortestDelta(i)
        const absD = Math.abs(d)
        const carouselX = d * 2.18
        const carouselZ = i === 0 ? 0.72 : -0.45 - absD * 0.78
        const carouselY = Math.sin(t * 1.8 + i * 0.9) * (i === 0 ? 0.08 : 0.04)
        const carouselRotY = -d * 0.44
        const carouselScale = i === 0 ? 1.1 : Math.max(0.68, 0.92 - absD * 0.1)

        // Hitung target posisi dan rotasi kartu
        let tx = THREE.MathUtils.lerp(cx, carouselX, diveBlend)
        let ty = THREE.MathUtils.lerp(baseY, carouselY, diveBlend)
        let tz = THREE.MathUtils.lerp(cz, carouselZ, diveBlend)
        let tRotY = lerpAngle(circleFacing, carouselRotY, diveBlend)
        let tRotX = THREE.MathUtils.lerp((1 - flipProgress) * -0.42, 0, diveBlend)
        let tScale = THREE.MathUtils.lerp(0.95, carouselScale, diveBlend)

        if (heroBlend > 0.001) {
          if (i === 0) {
            tx = THREE.MathUtils.lerp(tx, 0, heroBlend)
            ty = THREE.MathUtils.lerp(ty, 0.92 + Math.sin(t * 1.6) * 0.06, heroBlend)
            tz = THREE.MathUtils.lerp(tz, 1.45, heroBlend)
            tRotY = lerpAngle(tRotY, Math.sin((t - PHASE_2_END) * 0.95) * 0.22, heroBlend)
            tRotX = THREE.MathUtils.lerp(tRotX, -0.03, heroBlend)
            tScale = THREE.MathUtils.lerp(tScale, 1.18, heroBlend)
          } else {
            const bgAngle = (i / (len - 1)) * Math.PI * 2 + t * 0.18
            tx = THREE.MathUtils.lerp(tx, Math.cos(bgAngle) * 5.7, heroBlend)
            tz = THREE.MathUtils.lerp(tz, Math.sin(bgAngle) * 3.8 - 2.5, heroBlend)
            tScale = THREE.MathUtils.lerp(tScale, 0.82, heroBlend)
          }
        }

        // Redam pergerakan tiap kartu agar selalu mengalir mulus
        const follow = 6.2
        st.x = damp(st.x, tx, follow, dt)
        st.y = damp(st.y, ty, follow, dt)
        st.z = damp(st.z, tz, follow, dt)
        st.rotX = damp(st.rotX, tRotX, follow, dt)
        st.rotY = lerpAngle(st.rotY, tRotY, 1 - Math.exp(-follow * dt))
        st.scale = damp(st.scale, tScale, follow, dt)

        handle.group.position.set(st.x, st.y, st.z)
        handle.group.rotation.set(st.rotX, st.rotY, 0)
        handle.group.scale.setScalar(st.scale)
      }

      // Pemetaan waktu kurva kamera non-linear agar melambat anggun di Shot 3 (Hero Hold)
      const u = clamp01(t / TOTAL_DURATION)
      // Kurva waktu: sedikit melambat di rentang 0.55 - 0.80 supaya mata puas menikmati kartu hero
      const curveT = clamp01(u - Math.sin(u * Math.PI * 2) * 0.035)
      curves.posCurve.getPointAt(curveT, desiredCamPos)
      curves.lookCurve.getPointAt(curveT, desiredLookAt)

      // Redaman eksponensial kamera memberi rasa bobot seperti crane/drone kamera sungguhan
      const camLambda = 4.4
      smoothCamPos.x = damp(smoothCamPos.x, desiredCamPos.x, camLambda, dt)
      smoothCamPos.y = damp(smoothCamPos.y, desiredCamPos.y, camLambda, dt)
      smoothCamPos.z = damp(smoothCamPos.z, desiredCamPos.z, camLambda, dt)

      smoothLookAt.x = damp(smoothLookAt.x, desiredLookAt.x, 5.0, dt)
      smoothLookAt.y = damp(smoothLookAt.y, desiredLookAt.y, 5.0, dt)
      smoothLookAt.z = damp(smoothLookAt.z, desiredLookAt.z, 5.0, dt)

      const targetFov = t < PHASE_1_END ? 47 : t < PHASE_2_END ? 42 : t < PHASE_3_END ? 36 : 38
      smoothFov = damp(smoothFov, targetFov, 3.2, dt)
      camera.fov = smoothFov
      camera.updateProjectionMatrix()

      camera.position.copy(smoothCamPos)
      camera.lookAt(smoothLookAt)

      // Sapuan cahaya kilau melintasi permukaan foil kartu secara halus
      sheenLight.position.set(Math.sin(t * 1.25) * 3.6, 1.4 + Math.cos(t * 0.9) * 1.0, 4.2)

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
      style={{ opacity: 0 }}
    >
      <div ref={hostRef} className="size-full" />

      {/* Header tipis di atas arena 3D + tombol Suara dan Lewati */}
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
              const resumeAudio = () => {
                if (elapsedRef.current < 4.8) void playIntroAudio(elapsedRef.current)
                else playSfx('deck-lock')
              }
              if (audioBlocked && soundOn) {
                setAudioBlocked(false)
                resumeAudio()
              } else {
                const next = !soundOn
                toggleSound()
                setAudioBlocked(false)
                if (next) resumeAudio()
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
