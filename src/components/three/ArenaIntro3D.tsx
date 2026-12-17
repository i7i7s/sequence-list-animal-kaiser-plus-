import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Volume2, VolumeX } from 'lucide-react'
import { rareCardArt, rareCardArtDirect } from '@/lib/art'
import { catalogArt } from '@/lib/collection'
import { RARITY } from '@/lib/look'
import { useSettings } from '@/lib/settings'
import { isIntroAudioPlaying, playIntroAudio, playSfx, stopIntroAudio, useSoundEnabled } from '@/lib/sound'
import type { VersionId } from '@/lib/version'
import { createArcadeCardMesh, createVelvetEnvMap, rarityAccentHex, type ArcadeCardHandle } from '@/lib/three/cardTexture'
import type { FeaturedPrize } from './PrizeCarousel3D'

interface Props {
  version: VersionId
  versionLabel: string
  items: readonly FeaturedPrize[]
  onDone: () => void
}

/**
 * Koreografi sinematik 6,0 detik yang tersinkron dengan audio arena 5,54 detik:
 * 0,0 - 1,0 dtk : Pencahayaan arena Velvet Crimson menyala & menetapkan komposisi koloseum.
 * 1,0 - 2,0 dtk : Kamera meluncur halus masuk ke dalam arena bebas hambatan pilar.
 * 2,0 - 3,5 dtk : Kartu hadiah bermunculan membentuk lengkungan dan membalik serentak.
 * 3,5 - 5,0 dtk : Sorotan kartu utama dengan cahaya kelangkaan khusus.
 * 5,0 - 6,0 dtk : Kamera mendarat tepat ke posisi panggung utama Beranda lalu memudar mulus.
 */
const TOTAL_DURATION = 6.0
const PHASE_1_END = 1.0
const PHASE_2_END = 2.0
const PHASE_3_END = 3.5
const PHASE_4_END = 5.0
const FADE_OUT_START = 5.45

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
const lerpAngle = (a: number, b: number, t: number) => {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  return a + diff * t
}
const damp = (current: number, target: number, lambda: number, dt: number) =>
  THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt))

function createArenaFloorTexture(): THREE.CanvasTexture {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const cx = size / 2
  const cy = size / 2

  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5)
  bg.addColorStop(0, '#4a181e')
  bg.addColorStop(0.42, '#2d0e12')
  bg.addColorStop(0.82, '#1d080b')
  bg.addColorStop(1, '#120406')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, size, size)

  const rings = [110, 195, 290, 390, 465, 495]
  rings.forEach((r, idx) => {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(245, 158, 11, 0.58)' : 'rgba(248, 113, 113, 0.28)'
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
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)'
    ctx.lineWidth = 4
    ctx.stroke()
  }

  const labels = ['DECK A', 'DECK B', 'DECK C', 'DECK D']
  labels.forEach((label, i) => {
    const angle = (i * Math.PI) / 2 + Math.PI / 4
    ctx.save()
    ctx.rotate(angle)
    ctx.fillStyle = 'rgba(255, 243, 209, 0.9)'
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
  ctx.strokeStyle = '#f59e0b'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.restore()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createPillarBadgeTexture(deck: string, colorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 512
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#230a0d'
  ctx.fillRect(0, 0, 256, 512)

  ctx.strokeStyle = '#f59e0b'
  ctx.lineWidth = 10
  ctx.strokeRect(10, 10, 236, 492)

  ctx.fillStyle = colorHex
  ctx.fillRect(22, 26, 212, 34)
  ctx.fillRect(22, 452, 212, 34)

  ctx.fillStyle = '#fff3d1'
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
 * Intro sinematik Arena Animal Kaiser 3D bernuansa Velvet Crimson & Royal Gold.
 * Seluruh orbit kamera berada di dalam lingkar pilar sehingga kartu utama selalu terlihat bersih tanpa terhalang objek depan.
 */
export function ArenaIntro3D({ version, versionLabel, items, onDone }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const skipBtnRef = useRef<HTMLButtonElement>(null)

  const { effectiveReducedMotion, effectiveGraphicsQuality } = useSettings()
  const reduced = effectiveReducedMotion
  const lowPerf = effectiveGraphicsQuality === 'low'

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
    const prevOverflow = document.body.style.overflow
    const prevOverscroll = document.documentElement.style.overscrollBehavior
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overscrollBehavior = 'none'
    const focusId = requestAnimationFrame(() => skipBtnRef.current?.focus())

    let cancelled = false
    if (soundOn && !isIntroAudioPlaying()) {
      void playIntroAudio(0).then((ok) => {
        if (!cancelled && !ok) setAudioBlocked(true)
      })
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        closeIntro()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelled = true
      cancelAnimationFrame(focusId)
      document.body.style.overflow = prevOverflow
      document.documentElement.style.overscrollBehavior = prevOverscroll
      stopIntroAudio()
      window.removeEventListener('keydown', onKey)
      returnFocus?.focus?.()
    }
  }, [reduced, items.length, soundOn])

  useEffect(() => {
    const host = hostRef.current
    if (!host || reduced || items.length === 0) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !lowPerf, powerPreference: lowPerf ? 'low-power' : 'high-performance' })
    } catch {
      onDoneRef.current()
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPerf ? 1.25 : 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setClearColor(0x190608, 1)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    host.innerHTML = ''
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x190608, 0.017)
    const envMap = lowPerf ? null : createVelvetEnvMap(renderer)
    if (envMap) scene.environment = envMap

    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100)

    const heroAccent = rarityAccentHex(items[0].card.rarity)
    const ambientLight = new THREE.AmbientLight(0xfff5f5, 0.15)
    scene.add(ambientLight)

    const topKey = new THREE.DirectionalLight(0xfff3d1, 0.25)
    topKey.position.set(4, 15, 6)
    scene.add(topKey)

    const crimsonFill = new THREE.PointLight(0xe11d48, 1, 28)
    crimsonFill.position.set(-5.5, 4.2, 3.5)
    scene.add(crimsonFill)

    const heroSpot = new THREE.PointLight(heroAccent, 2, 24)
    heroSpot.position.set(0, 4.8, 2.2)
    scene.add(heroSpot)

    const sheenLight = new THREE.PointLight(0xfff3d1, 1, 18)
    sheenLight.position.set(2.5, 1.5, 4.5)
    scene.add(sheenLight)

    const disposables: { dispose: () => void }[] = []
    if (envMap) disposables.push(envMap)

    // 1. Lantai Arena sirkular luas agar pilar berdiri di tepi luar (radius 13.0)
    const floorTex = createArenaFloorTexture()
    disposables.push(floorTex)
    const floorGeo = new THREE.CylinderGeometry(16.8, 17.5, 0.45, 64)
    const floorTopMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.35 })
    const floorSideMat = new THREE.MeshStandardMaterial({ color: 0x260b0e, roughness: 0.5, metalness: 0.6 })
    disposables.push(floorGeo, floorTopMat, floorSideMat)
    const floorMesh = new THREE.Mesh(floorGeo, [floorSideMat, floorTopMat, floorSideMat])
    floorMesh.position.y = -2.2
    scene.add(floorMesh)

    // 2. Pedestal tengah + cincin emas-koral
    const pedGeo = new THREE.CylinderGeometry(2.65, 3.2, 0.3, 32)
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x2b0d11, roughness: 0.35, metalness: 0.72 })
    disposables.push(pedGeo, pedMat)
    const pedestal = new THREE.Mesh(pedGeo, pedMat)
    pedestal.position.y = -1.92
    scene.add(pedestal)

    const innerRingGeo = new THREE.TorusGeometry(4.1, 0.055, 12, 72)
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      metalness: 0.85,
      roughness: 0.2,
    })
    disposables.push(innerRingGeo, innerRingMat)
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat)
    innerRing.rotation.x = Math.PI / 2
    innerRing.position.y = -1.86
    scene.add(innerRing)

    const outerRingGeo = new THREE.TorusGeometry(8.2, 0.065, 12, 84)
    const outerRingMat = new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.5 })
    disposables.push(outerRingGeo, outerRingMat)
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat)
    outerRing.rotation.x = Math.PI / 2
    outerRing.position.y = -1.9
    scene.add(outerRing)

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
    heroHalo.position.set(0, 0.78, 0.7)
    scene.add(heroHalo)

    // 3. 4 Pilar Monolit DECK A-D pada radius luar 13.0 agar tidak pernah memotong lintasan kamera
    const pillarDefs = [
      { deck: 'A', angle: Math.PI * 0.25, color: '#f59e0b' },
      { deck: 'B', angle: Math.PI * 0.75, color: '#38bdf8' },
      { deck: 'C', angle: Math.PI * 1.25, color: '#e11d48' },
      { deck: 'D', angle: Math.PI * 1.75, color: '#fb7185' },
    ] as const

    const pillarBodyGeo = new THREE.BoxGeometry(1.55, 7.6, 0.85)
    const pillarDarkMat = new THREE.MeshStandardMaterial({ color: 0x2b0e12, metalness: 0.7, roughness: 0.35 })
    const beaconGeo = new THREE.OctahedronGeometry(0.42, 0)
    const beamGeo = new THREE.ConeGeometry(2.2, 10.5, 24, 1, true)
    disposables.push(pillarBodyGeo, pillarDarkMat, beaconGeo, beamGeo)

    const beacons: THREE.Mesh[] = []
    pillarDefs.forEach(({ deck, angle, color }) => {
      const r = 13.0
      const px = Math.cos(angle) * r
      const pz = Math.sin(angle) * r

      const badgeTex = createPillarBadgeTexture(deck, color)
      const badgeMat = new THREE.MeshStandardMaterial({
        map: badgeTex,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.26,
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
        opacity: 0.06,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
      disposables.push(beamMat)
      const beam = new THREE.Mesh(beamGeo, beamMat)
      beam.position.set(px * 0.72, 2.9, pz * 0.72)
      beam.lookAt(0, -1.5, 0)
      beam.rotateX(-Math.PI / 2)
      scene.add(beam)
    })

    // 4. Dinding rusuk koloseum luar (radius 16.5)
    const ribGeo = new THREE.BoxGeometry(0.45, 9.5, 1.4)
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x260b0e, metalness: 0.55, roughness: 0.5 })
    disposables.push(ribGeo, ribMat)
    const ribs = new THREE.InstancedMesh(ribGeo, ribMat, 16)
    const ribDummy = new THREE.Object3D()
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      ribDummy.position.set(Math.cos(a) * 16.5, 2.2, Math.sin(a) * 16.5)
      ribDummy.lookAt(0, 2.2, 0)
      ribDummy.updateMatrix()
      ribs.setMatrixAt(i, ribDummy.matrix)
    }
    scene.add(ribs)

    // 5. Partikel debu emas kaisar
    const PARTICLE_COUNT = lowPerf ? 60 : 120
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3)
    const particleSeeds = Array.from({ length: PARTICLE_COUNT }, () => ({
      r: 2.0 + Math.random() * 10.5,
      a: Math.random() * Math.PI * 2,
      y: -1.8 + Math.random() * 9.0,
      speed: 0.25 + Math.random() * 0.55,
    }))
    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3))
    const particleMat = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.12,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    disposables.push(particleGeo, particleMat)
    const embers = new THREE.Points(particleGeo, particleMat)
    scene.add(embers)

    // 6. Kartu hadiah 3D (maksimal 12 di arena agar busur rapi dan bebas tumpang tindih)
    const introItems = items.slice(0, 12)
    const handles: ArcadeCardHandle[] = introItems.map((item) => {
      const url = rareCardArt(version, item.card.code, item.card.rarity) ?? catalogArt(version, item.card.code).proxy
      const fb = rareCardArtDirect(version, item.card.code, item.card.rarity) ?? catalogArt(version, item.card.code).direct
      const h = createArcadeCardMesh(item.card, url, {
        quality: lowPerf ? 'low' : 'high',
        fallbackUrl: fb,
      })
      scene.add(h.group)
      return h
    })

    // 7. Kurva kamera yang tetap berada di dalam radius 8,8 (jauh di dalam lingkaran pilar 13,0)
    const buildCameraPaths = (portrait: boolean) => {
      const pZ = portrait ? 1.15 : 0
      const posCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(-2.4, 13.8, 8.0 + pZ),
          new THREE.Vector3(3.6, 8.2, 7.6 + pZ),
          new THREE.Vector3(5.2, 2.2, 6.8 + pZ),
          new THREE.Vector3(-1.4, 1.05, 5.8 + pZ),
          new THREE.Vector3(0.55, 0.52, 5.9 + pZ * 0.5),
          new THREE.Vector3(0, 0.18, 6.15 + pZ * 0.3),
        ],
        false,
        'catmullrom',
        0.5,
      )

      const lookCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0, -1.0, 0),
          new THREE.Vector3(0, -0.35, 0),
          new THREE.Vector3(0, 0.35, 0),
          new THREE.Vector3(0, 0.72, 0.9),
          new THREE.Vector3(0, 0.32, 0.35),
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

    const smoothCamPos = curves.posCurve.getPoint(0)
    const smoothLookAt = curves.lookCurve.getPoint(0)
    const desiredCamPos = new THREE.Vector3()
    const desiredLookAt = new THREE.Vector3()
    camera.position.copy(smoothCamPos)
    camera.lookAt(smoothLookAt)
    let smoothFov = 48

    const len = introItems.length
    const shortestDelta = (idx: number) => {
      let d = idx
      if (d > len / 2) d -= len
      return d
    }

    const circleRadius = Math.max(4.5, len * 0.42)
    const cardState = introItems.map((_, i) => {
      const a = (i / len) * Math.PI * 2 + Math.PI * 0.5
      const cx = Math.cos(a) * circleRadius
      const cz = Math.sin(a) * circleRadius
      return {
        x: cx,
        y: -0.4,
        z: cz,
        rotX: -0.4,
        rotY: Math.atan2(cx, cz) + Math.PI,
        scale: 0.92,
      }
    })

    let raf = 0
    let doneCalled = false
    let heroChimePlayed = false
    let currentShot: 1 | 2 | 3 | 4 = 1
    let lastNow = performance.now()
    let activeElapsed = 0

    const onContextLost = (e: Event) => {
      e.preventDefault()
      if (!doneCalled) {
        doneCalled = true
        stopIntroAudio()
        onDoneRef.current()
      }
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)

    const animate = (now: number) => {
      const rawDt = (now - lastNow) / 1000
      lastNow = now
      if (document.hidden) {
        raf = requestAnimationFrame(animate)
        return
      }
      const dt = Math.min(Math.max(rawDt, 0), 0.05)
      activeElapsed += dt
      const t = activeElapsed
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

      const nextShot: 1 | 2 | 3 | 4 = t < PHASE_1_END + 0.5 ? 1 : t < PHASE_3_END ? 2 : t < PHASE_4_END ? 3 : 4
      if (nextShot !== currentShot) {
        currentShot = nextShot
        setShotIdx(nextShot)
      }

      // Aktivasi cahaya bertahap pada 0.0 - 1.0 dtk
      const lightWarmup = smoothstep(0, PHASE_1_END, t)
      ambientLight.intensity = 0.18 + lightWarmup * (lowPerf ? 1.25 : 0.98)
      topKey.intensity = 0.3 + lightWarmup * 1.75
      crimsonFill.intensity = 2 + lightWarmup * 12
      heroSpot.intensity = 3 + lightWarmup * 15
      sheenLight.intensity = 1.5 + lightWarmup * 7

      if (!heroChimePlayed && t >= PHASE_3_END) {
        heroChimePlayed = true
        playSfx('deck-lock')
      }

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${clamp01(t / TOTAL_DURATION)})`
      }
      if (overlayRef.current) {
        const fadeOut = t >= FADE_OUT_START ? 1 - smootherstep(FADE_OUT_START, TOTAL_DURATION, t) : 1
        overlayRef.current.style.opacity = String(fadeOut)
      }

      innerRing.rotation.z = t * 0.32
      outerRing.rotation.z = -t * 0.18
      beacons.forEach((b, i) => {
        b.rotation.y = t * 0.95 + i
        b.position.y = 5.95 + Math.sin(t * 1.8 + i) * 0.15
      })

      const posAttr = particleGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const s = particleSeeds[i]
        const ang = s.a + t * 0.14 * s.speed
        const py = ((s.y + t * 0.45 * s.speed + 1.8) % 9.0) - 1.8
        posAttr.setXYZ(i, Math.cos(ang) * s.r, py, Math.sin(ang) * s.r)
      }
      posAttr.needsUpdate = true

      // Sorotan kartu utama di 3.5 - 5.0 dtk, berlanjut ke panggung Beranda di 5.0 - 6.0 dtk
      const heroBlend = smootherstep(PHASE_3_END - 0.3, PHASE_3_END + 0.55, t) * (1 - smootherstep(PHASE_4_END - 0.2, PHASE_4_END + 0.6, t))
      const diveBlend = smootherstep(PHASE_4_END - 0.25, TOTAL_DURATION - 0.35, t)

      heroHaloMat.opacity = heroBlend * 0.85
      heroHalo.scale.setScalar(0.76 + heroBlend * 0.3)
      heroHalo.rotation.z = t * 0.72

      for (let i = 0; i < len; i++) {
        const handle = handles[i]
        const st = cardState[i]

        const circleAngle = (i / len) * Math.PI * 2 + Math.PI * 0.5 + t * 0.16
        const cx = Math.cos(circleAngle) * circleRadius
        const cz = Math.sin(circleAngle) * circleRadius

        // Seluruh kartu selesai membalik 180 derajat sebelum t = 3.5s
        const flipStart = PHASE_2_END + (i / Math.max(1, len)) * 0.78
        const flipRaw = clamp01((t - flipStart) / 0.68)
        const flipProgress = easeInOutQuart(flipRaw)
        const flipLiftArc = Math.sin(flipProgress * Math.PI) * 0.32
        const baseY = -0.35 + flipProgress * 1.0 + flipLiftArc + Math.sin(t * 1.7 + i * 0.8) * 0.06
        const circleFacing = Math.atan2(cx, cz) + Math.PI * (1 - flipProgress)

        const d = shortestDelta(i)
        const absD = Math.abs(d)
        const carouselX = d * 2.15
        const carouselZ = i === 0 ? 0.72 : -0.45 - absD * 0.78
        const carouselY = Math.sin(t * 1.6 + i * 0.9) * (i === 0 ? 0.065 : 0.03)
        const carouselRotY = -d * 0.44
        const carouselScale = i === 0 ? 1.08 : Math.max(0.68, 0.9 - absD * 0.1)

        let tx = THREE.MathUtils.lerp(cx, carouselX, diveBlend)
        let ty = THREE.MathUtils.lerp(baseY, carouselY, diveBlend)
        let tz = THREE.MathUtils.lerp(cz, carouselZ, diveBlend)
        let tRotY = lerpAngle(circleFacing, carouselRotY, diveBlend)
        let tRotX = THREE.MathUtils.lerp((1 - flipProgress) * -0.4, 0, diveBlend)
        let tScale = THREE.MathUtils.lerp(0.92, carouselScale, diveBlend)

        if (heroBlend > 0.001) {
          if (i === 0) {
            tx = THREE.MathUtils.lerp(tx, 0, heroBlend)
            ty = THREE.MathUtils.lerp(ty, 0.78 + Math.sin(t * 1.6) * 0.05, heroBlend)
            tz = THREE.MathUtils.lerp(tz, 1.35, heroBlend)
            tRotY = lerpAngle(tRotY, Math.sin((t - PHASE_3_END) * 1.05) * 0.2, heroBlend)
            tRotX = THREE.MathUtils.lerp(tRotX, -0.02, heroBlend)
            tScale = THREE.MathUtils.lerp(tScale, 1.16, heroBlend)
          } else {
            const bgAngle = (i / Math.max(1, len - 1)) * Math.PI * 2 + t * 0.18
            tx = THREE.MathUtils.lerp(tx, Math.cos(bgAngle) * 5.6, heroBlend)
            tz = THREE.MathUtils.lerp(tz, Math.sin(bgAngle) * 3.6 - 2.6, heroBlend)
            tScale = THREE.MathUtils.lerp(tScale, 0.8, heroBlend)
          }
        }

        const follow = 7.8
        st.x = damp(st.x, tx, follow, dt)
        st.y = damp(st.y, ty, follow, dt)
        st.z = damp(st.z, tz, follow, dt)
        st.rotX = damp(st.rotX, tRotX, follow, dt)
        st.rotY = lerpAngle(st.rotY, tRotY, 1 - Math.exp(-follow * dt))
        st.scale = damp(st.scale, tScale, follow, dt)

        handle.group.position.set(st.x, st.y, st.z)
        handle.group.rotation.set(st.rotX, st.rotY, 0)
        handle.group.scale.setScalar(st.scale)
        handle.updateTiltHighlight(st.rotX, st.rotY)
      }

      // Gunakan .getPoint(u) seragam fase agar posisi dan arah pandang selalu sinkron tanpa terjebak di belakang pilar
      const u = clamp01(t / TOTAL_DURATION)
      curves.posCurve.getPoint(u, desiredCamPos)
      curves.lookCurve.getPoint(u, desiredLookAt)

      const camLambda = 8.4
      smoothCamPos.x = damp(smoothCamPos.x, desiredCamPos.x, camLambda, dt)
      smoothCamPos.y = damp(smoothCamPos.y, desiredCamPos.y, camLambda, dt)
      smoothCamPos.z = damp(smoothCamPos.z, desiredCamPos.z, camLambda, dt)

      smoothLookAt.x = damp(smoothLookAt.x, desiredLookAt.x, 8.8, dt)
      smoothLookAt.y = damp(smoothLookAt.y, desiredLookAt.y, 8.8, dt)
      smoothLookAt.z = damp(smoothLookAt.z, desiredLookAt.z, 8.8, dt)

      const targetFov = t < PHASE_2_END ? 46 : t < PHASE_3_END ? 41 : t < PHASE_4_END ? 36 : 37
      smoothFov = damp(smoothFov, targetFov, 4.5, dt)
      camera.fov = smoothFov
      camera.updateProjectionMatrix()

      camera.position.copy(smoothCamPos)
      camera.lookAt(smoothLookAt)

      sheenLight.position.set(Math.sin(t * 1.4) * 3.5, 1.4 + Math.cos(t * 1.0) * 0.9, 4.2)

      renderer.render(scene, camera)
    }

    raf = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      handles.forEach((h) => h.dispose())
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
    }
  }, [version, items, reduced, lowPerf])

  if (reduced || !hero) return null

  const shotCopy =
    shotIdx === 1
      ? 'KOLOSEUM DECK A • B • C • D'
      : shotIdx === 2
        ? 'MEMBUKA KARTU HADIAH UTAMA'
        : shotIdx === 3
          ? `${RARITY[hero.card.rarity].label.toUpperCase()} • ${hero.card.name.toUpperCase()}`
          : 'MASUK KONSOL PILIH KARTU'

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Intro arena 3D Animal Kaiser Plus+ ${versionLabel}`}
      className="fixed inset-0 z-50 touch-none overscroll-none bg-[#190608]"
      style={{ opacity: 1 }}
    >
      <div ref={hostRef} className="size-full" />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-4 pt-[max(1rem,env(safe-area-inset-top))] md:p-6">
        <div className="rounded-[14px] border border-[#b8626b] bg-[#230a0d]/85 px-3.5 py-2">
          <div className="font-mono text-[11px] font-extrabold tracking-widest text-[#fff3d1]">ANIMAL KAISER PLUS+</div>
          <div className="text-xs font-bold text-[#f3c8cc]">{versionLabel} • Koloseum 3D</div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            aria-label={soundOn && !audioBlocked ? 'Matikan suara' : 'Nyalakan suara intro'}
            onClick={() => {
              const resumeAudio = () => {
                if (elapsedRef.current < 4.5) void playIntroAudio(elapsedRef.current)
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
            className="flex min-h-11 items-center gap-1.5 rounded-[11px] border border-[#b8626b] bg-[#230a0d]/90 px-3 text-xs font-extrabold text-[#fff3d1] transition-transform active:scale-95"
          >
            {soundOn && !audioBlocked ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
            <span>{audioBlocked && soundOn ? 'Nyalakan suara' : soundOn ? 'Suara aktif' : 'Senyap'}</span>
          </button>

          <button
            ref={skipBtnRef}
            type="button"
            onClick={closeIntro}
            className="flex min-h-11 min-w-24 items-center justify-center rounded-[11px] border border-[#f59e0b] bg-[#fff3d1] px-4 text-sm font-extrabold text-[#230a0d] shadow-lg transition-transform active:scale-95"
          >
            Lewati
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="font-mono text-[11px] font-extrabold tracking-widest text-[#fbbf24]">SHOT {shotIdx} / 4</div>
              <div className="vc-font-display mt-0.5 text-lg font-bold tracking-wide text-[#fff5f5] drop-shadow sm:text-2xl">{shotCopy}</div>
            </div>
            <span className="hidden font-mono text-xs font-bold text-[#f3c8cc] sm:inline">Tekan Esc atau Lewati untuk langsung masuk</span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
            <div
              ref={barRef}
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#dc4c4c] via-[#f59e0b] to-[#fff3d1]"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
