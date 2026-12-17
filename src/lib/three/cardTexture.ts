import * as THREE from 'three'
import { RARITY } from '@/lib/look'
import type { Card } from '@/lib/predictor'
import type { EffectiveGraphicsQuality } from '@/lib/settings'
import type { CardRarity } from '@/types/sequence'

/** Proporsi asli kartu arcade Animal Kaiser Plus+ (59mm x 86mm). */
export const CARD_W = 2.04
export const CARD_H = 2.98
export const CARD_R = 0.14
export const CARD_DEPTH = 0.044

const RIM_HEX: Record<CardRarity, number> = {
  ULTRA: 0xef4444,
  GOLD: 0xf59e0b,
  ILLUSTRATION: 0x0ea5e9,
  SILVER: 0xcbd5e1,
  BRONZE: 0xd97745,
  NORMAL: 0x78716c,
}

export function rarityAccentHex(rarity: CardRarity): number {
  return RIM_HEX[rarity]
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape()
  const hw = w / 2
  const hh = h / 2
  s.moveTo(-hw + r, -hh)
  s.lineTo(hw - r, -hh)
  s.quadraticCurveTo(hw, -hh, hw, -hh + r)
  s.lineTo(hw, hh - r)
  s.quadraticCurveTo(hw, hh, hw - r, hh)
  s.lineTo(-hw + r, hh)
  s.quadraticCurveTo(-hw, hh, -hw, hh - r)
  s.lineTo(-hw, -hh + r)
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh)
  return s
}

/** Geometri wajah kartu bersudut membulat dengan pemetaan UV [0..1] presisi. */
function createCardFaceGeometry(w: number, h: number, r: number): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(roundedRectShape(w, h, r), 12)
  const pos = geo.attributes.position
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    uv[i * 2] = (x + w / 2) / w
    uv[i * 2 + 1] = (y + h / 2) / h
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geo
}

let sharedRimGeo: THREE.ExtrudeGeometry | null = null
let sharedFaceGeo: THREE.ShapeGeometry | null = null
let sharedSelectGeo: THREE.ExtrudeGeometry | null = null
let sharedBackTex: THREE.CanvasTexture | null = null
let sharedHoloTex: THREE.CanvasTexture | null = null
let sharedShadowTex: THREE.CanvasTexture | null = null

function getRimGeometry(): THREE.ExtrudeGeometry {
  if (!sharedRimGeo) {
    sharedRimGeo = new THREE.ExtrudeGeometry(roundedRectShape(CARD_W, CARD_H, CARD_R), {
      depth: CARD_DEPTH,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3,
      curveSegments: 12,
    })
    sharedRimGeo.translate(0, 0, -CARD_DEPTH / 2)
  }
  return sharedRimGeo
}

function getFaceGeometry(): THREE.ShapeGeometry {
  if (!sharedFaceGeo) {
    sharedFaceGeo = createCardFaceGeometry(CARD_W - 0.03, CARD_H - 0.03, CARD_R - 0.01)
  }
  return sharedFaceGeo
}

function getSelectGeometry(): THREE.ExtrudeGeometry {
  if (!sharedSelectGeo) {
    const outer = roundedRectShape(CARD_W + 0.14, CARD_H + 0.14, CARD_R + 0.06)
    const inner = roundedRectShape(CARD_W + 0.04, CARD_H + 0.04, CARD_R + 0.02)
    outer.holes.push(inner)
    sharedSelectGeo = new THREE.ExtrudeGeometry(outer, {
      depth: 0.02,
      bevelEnabled: false,
      curveSegments: 10,
    })
    sharedSelectGeo.translate(0, 0, -0.01)
  }
  return sharedSelectGeo
}

/** Lingkungan pantulan studio hangat Velvet Crimson + Royal Gold via PMREM tanpa unduhan HDR eksternal. */
export function createVelvetEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  const envScene = new THREE.Scene()
  envScene.background = new THREE.Color(0x280c10)

  const panelGeo = new THREE.PlaneGeometry(8, 5)
  const warmCreamMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1, side: THREE.DoubleSide })
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  const crimsonMat = new THREE.MeshBasicMaterial({ color: 0xdc4c4c, side: THREE.DoubleSide })

  const topPanel = new THREE.Mesh(panelGeo, warmCreamMat)
  topPanel.position.set(0, 6.5, 3)
  topPanel.lookAt(0, 0, 0)
  envScene.add(topPanel)

  const leftPanel = new THREE.Mesh(panelGeo, goldMat)
  leftPanel.position.set(-7, 1.5, 3.5)
  leftPanel.lookAt(0, 0, 0)
  envScene.add(leftPanel)

  const rightPanel = new THREE.Mesh(panelGeo, crimsonMat)
  rightPanel.position.set(7, 1.5, 3.5)
  rightPanel.lookAt(0, 0, 0)
  envScene.add(rightPanel)

  const rt = pmrem.fromScene(envScene, 0.04)
  panelGeo.dispose()
  warmCreamMat.dispose()
  goldMat.dispose()
  crimsonMat.dispose()
  pmrem.dispose()
  return rt.texture
}

function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60)
  grad.addColorStop(0, 'rgba(10, 2, 4, 0.65)')
  grad.addColorStop(0.55, 'rgba(15, 3, 5, 0.28)')
  grad.addColorStop(1, 'rgba(15, 3, 5, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(canvas)
  sharedShadowTex = tex
  return tex
}

/** Bayangan kontak lembut di bawah kartu agar kartu terasa menyatu dengan panggung. */
export function createContactShadowMesh(width = 2.1, depth = 1.05): { mesh: THREE.Mesh; dispose: () => void } {
  const geo = new THREE.PlaneGeometry(width, depth)
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.rotation.x = -Math.PI / 2
  return {
    mesh,
    dispose: () => {
      geo.dispose()
      mat.dispose()
    },
  }
}

/** Peta kekasaran diagonal agar permukaan kartu menangkap kilau foil saat diputar. */
export function getHoloRoughnessTexture(): THREE.CanvasTexture {
  if (sharedHoloTex) return sharedHoloTex
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#5a5a5a'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = -256; i < 512; i += 24) {
    const grad = ctx.createLinearGradient(i, 0, i + 24, 24)
    grad.addColorStop(0, '#2a2a2a')
    grad.addColorStop(0.5, '#969696')
    grad.addColorStop(1, '#2a2a2a')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + 14, 0)
    ctx.lineTo(i + 270, 256)
    ctx.lineTo(i + 256, 256)
    ctx.closePath()
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  sharedHoloTex = tex
  return tex
}

/** Punggung kartu Animal Kaiser Plus+ bergaya foil emas-hitam. */
export function getCardBackTexture(): THREE.CanvasTexture {
  if (sharedBackTex) return sharedBackTex
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 746
  const ctx = canvas.getContext('2d')!

  const bg = ctx.createLinearGradient(0, 0, 512, 746)
  bg.addColorStop(0, '#1e1b18')
  bg.addColorStop(0.5, '#12100e')
  bg.addColorStop(1, '#261f12')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 746)

  ctx.save()
  ctx.translate(256, 373)
  for (let i = 0; i < 24; i++) {
    ctx.rotate((Math.PI * 2) / 24)
    ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.08)' : 'rgba(250, 204, 21, 0.02)'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(-22, -460)
    ctx.lineTo(22, -460)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  ctx.strokeStyle = '#facc15'
  ctx.lineWidth = 14
  ctx.strokeRect(24, 24, 464, 698)
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)'
  ctx.lineWidth = 4
  ctx.strokeRect(42, 42, 428, 662)

  const ring = ctx.createRadialGradient(256, 373, 24, 256, 373, 145)
  ring.addColorStop(0, '#fde047')
  ring.addColorStop(0.6, '#ca8a04')
  ring.addColorStop(1, '#713f12')
  ctx.fillStyle = ring
  ctx.beginPath()
  ctx.arc(256, 373, 132, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 8
  ctx.strokeStyle = '#161412'
  ctx.stroke()

  ctx.fillStyle = '#161412'
  ctx.font = '900 104px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('AK+', 256, 366)

  ctx.fillStyle = '#facc15'
  ctx.font = '800 24px ui-sans-serif, system-ui, sans-serif'
  ctx.fillText('ANIMAL KAISER PLUS+', 256, 560)
  ctx.fillStyle = 'rgba(250, 204, 21, 0.7)'
  ctx.font = '700 18px ui-monospace, monospace'
  ctx.fillText('SEQUENCE TRACKER', 256, 594)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  sharedBackTex = tex
  return tex
}

/** Tekstur cadangan bergaya kartu foil jika offline atau gambar gagal dimuat. */
export function createFallbackCardTexture(card: Pick<Card, 'code' | 'name' | 'rarity'>): THREE.CanvasTexture {
  const r = RARITY[card.rarity]
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 746
  const ctx = canvas.getContext('2d')!

  const grad = ctx.createLinearGradient(0, 0, 512, 746)
  grad.addColorStop(0, r.soft)
  grad.addColorStop(0.55, r.solid)
  grad.addColorStop(1, '#161412')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 746)

  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  for (let i = -300; i < 800; i += 44) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + 14, 0)
    ctx.lineTo(i + 320, 746)
    ctx.lineTo(i + 306, 746)
    ctx.closePath()
    ctx.fill()
  }

  ctx.strokeStyle = '#161412'
  ctx.lineWidth = 18
  ctx.strokeRect(18, 18, 476, 710)

  ctx.fillStyle = '#161412'
  ctx.fillRect(36, 38, 170, 48)
  ctx.fillStyle = '#facc15'
  ctx.font = '900 28px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(r.short, 54, 63)

  ctx.fillStyle = '#161412'
  ctx.font = '900 30px ui-monospace, monospace'
  ctx.textAlign = 'right'
  ctx.fillText(card.code, 472, 63)

  const initials = card.name
    .split(/[\s,]+/)
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
  ctx.fillStyle = '#ffffff'
  ctx.font = '900 190px ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(initials || card.code.slice(0, 2), 256, 345)

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(28, 560, 456, 158)
  ctx.fillStyle = '#161412'
  ctx.fillRect(28, 556, 456, 8)
  ctx.font = '900 38px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(card.name.slice(0, 20), 256, 622)
  ctx.fillStyle = r.ink
  ctx.font = '800 24px ui-sans-serif, system-ui, sans-serif'
  ctx.fillText(r.label.toUpperCase(), 256, 672)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

const texCache = new Map<string, Promise<THREE.Texture | null>>()
const CARD_BACK_URL = '/art/card-back.jpg'

/** Muat tekstur kartu resmi; kegagalan sementara tidak di-cache permanen agar percobaan ulang tetap bekerja. */
export function loadOfficialCardTexture(url: string): Promise<THREE.Texture | null> {
  const existing = texCache.get(url)
  if (existing) return existing

  const promise = new Promise<THREE.Texture | null>((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const tex = new THREE.Texture(img)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.minFilter = THREE.LinearMipmapLinearFilter
      tex.magFilter = THREE.LinearFilter
      tex.anisotropy = 8
      tex.needsUpdate = true
      resolve(tex)
    }
    img.onerror = () => {
      texCache.delete(url)
      resolve(null)
    }
    img.src = url
  })

  texCache.set(url, promise)
  return promise
}

export function loadCardBackTexture(): Promise<THREE.Texture | null> {
  return loadOfficialCardTexture(CARD_BACK_URL)
}

interface RarityMaterialSpec {
  roughness: number
  metalness: number
  clearcoat: number
  clearcoatRoughness: number
  iridescence: number
  iridescenceIOR: number
  sheen: number
  sheenColor: number
  envMapIntensity: number
}

function materialSpecForRarity(rarity: CardRarity): RarityMaterialSpec {
  switch (rarity) {
    case 'ULTRA':
      return {
        roughness: 0.16,
        metalness: 0.28,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        iridescence: 0.95,
        iridescenceIOR: 1.52,
        sheen: 0.3,
        sheenColor: 0xfef3c7,
        envMapIntensity: 0.72,
      }
    case 'ILLUSTRATION':
      return {
        roughness: 0.2,
        metalness: 0.22,
        clearcoat: 0.92,
        clearcoatRoughness: 0.1,
        iridescence: 0.72,
        iridescenceIOR: 1.4,
        sheen: 0.22,
        sheenColor: 0xe0f2fe,
        envMapIntensity: 0.62,
      }
    case 'GOLD':
      return {
        roughness: 0.22,
        metalness: 0.32,
        clearcoat: 0.86,
        clearcoatRoughness: 0.12,
        iridescence: 0.22,
        iridescenceIOR: 1.32,
        sheen: 0.38,
        sheenColor: 0xfde68a,
        envMapIntensity: 0.68,
      }
    case 'SILVER':
      return {
        roughness: 0.26,
        metalness: 0.28,
        clearcoat: 0.64,
        clearcoatRoughness: 0.16,
        iridescence: 0.1,
        iridescenceIOR: 1.25,
        sheen: 0.18,
        sheenColor: 0xf1f5f9,
        envMapIntensity: 0.54,
      }
    case 'BRONZE':
      return {
        roughness: 0.34,
        metalness: 0.2,
        clearcoat: 0.44,
        clearcoatRoughness: 0.2,
        iridescence: 0,
        iridescenceIOR: 1.2,
        sheen: 0.14,
        sheenColor: 0xfdba74,
        envMapIntensity: 0.46,
      }
    case 'NORMAL':
    default:
      return {
        roughness: 0.5,
        metalness: 0.05,
        clearcoat: 0.18,
        clearcoatRoughness: 0.28,
        iridescence: 0,
        iridescenceIOR: 1.2,
        sheen: 0,
        sheenColor: 0xffffff,
        envMapIntensity: 0.32,
      }
  }
}

export interface ArcadeCardHandle {
  group: THREE.Group
  frontMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial
  backMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial
  selectMesh: THREE.Mesh
  updateTiltHighlight: (rotX: number, rotY: number) => void
  dispose: () => void
}

/** Bangun objek kartu 3D dengan material foil yang dikalibrasi menurut kelangkaan asli kartu. */
export function createArcadeCardMesh(
  card: Pick<Card, 'code' | 'name' | 'rarity'>,
  artUrl?: string,
  options?: {
    quality?: EffectiveGraphicsQuality
    fallbackUrl?: string
    onTextureReady?: () => void
  },
): ArcadeCardHandle {
  const group = new THREE.Group()
  const quality = options?.quality ?? 'high'
  const spec = materialSpecForRarity(card.rarity)

  const fallbackTex = createFallbackCardTexture(card)
  const holoMap = getHoloRoughnessTexture()
  const rimMat = new THREE.MeshStandardMaterial({
    color: rarityAccentHex(card.rarity),
    metalness: quality === 'low' ? 0.45 : 0.8,
    roughness: quality === 'low' ? 0.38 : 0.22,
  })
  const rimMesh = new THREE.Mesh(getRimGeometry(), rimMat)
  group.add(rimMesh)

  const frontMat =
    quality === 'low'
      ? new THREE.MeshStandardMaterial({
          map: fallbackTex,
          roughness: spec.roughness + 0.12,
          metalness: spec.metalness * 0.6,
        })
      : new THREE.MeshPhysicalMaterial({
          map: fallbackTex,
          roughness: spec.roughness,
          metalness: spec.metalness,
          roughnessMap: holoMap,
          clearcoat: spec.clearcoat,
          clearcoatRoughness: spec.clearcoatRoughness,
          iridescence: spec.iridescence,
          iridescenceIOR: spec.iridescenceIOR,
          iridescenceThicknessRange: [140, 460],
          sheen: spec.sheen,
          sheenColor: new THREE.Color(spec.sheenColor),
          envMapIntensity: spec.envMapIntensity,
        })

  const frontMesh = new THREE.Mesh(getFaceGeometry(), frontMat)
  frontMesh.position.z = CARD_DEPTH / 2 + 0.017
  group.add(frontMesh)

  const backMat =
    quality === 'low'
      ? new THREE.MeshStandardMaterial({
          map: getCardBackTexture(),
          roughness: 0.48,
          metalness: 0.12,
        })
      : new THREE.MeshPhysicalMaterial({
          map: getCardBackTexture(),
          roughness: 0.4,
          metalness: 0.16,
          clearcoat: 0.55,
          clearcoatRoughness: 0.22,
          envMapIntensity: 0.48,
        })

  const backMesh = new THREE.Mesh(getFaceGeometry(), backMat)
  backMesh.position.z = -(CARD_DEPTH / 2 + 0.017)
  backMesh.rotation.y = Math.PI
  group.add(backMesh)

  const selectMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.92,
  })
  const selectMesh = new THREE.Mesh(getSelectGeometry(), selectMat)
  selectMesh.visible = false
  group.add(selectMesh)

  let alive = true
  const applyFront = (tex: THREE.Texture | null) => {
    if (!alive || !tex) return false
    frontMat.map = tex
    frontMat.needsUpdate = true
    options?.onTextureReady?.()
    return true
  }

  const safeFallbackUrl =
    options?.fallbackUrl && !options.fallbackUrl.includes('bandainamco-am.co.jp') ? options.fallbackUrl : undefined

  if (artUrl) {
    loadOfficialCardTexture(artUrl).then((tex) => {
      if (applyFront(tex)) return
      if (safeFallbackUrl && safeFallbackUrl !== artUrl) {
        loadOfficialCardTexture(safeFallbackUrl).then((fbTex) => {
          applyFront(fbTex)
        })
      }
    })
  } else if (safeFallbackUrl) {
    loadOfficialCardTexture(safeFallbackUrl).then((fbTex) => {
      applyFront(fbTex)
    })
  }

  loadCardBackTexture().then((tex) => {
    if (!alive || !tex) return
    backMat.map = tex
    backMat.needsUpdate = true
    options?.onTextureReady?.()
  })

  const updateTiltHighlight = (rotX: number, rotY: number) => {
    if (quality === 'low' || !(frontMat instanceof THREE.MeshPhysicalMaterial)) return
    if (spec.iridescence > 0) {
      const tiltMag = Math.min(1, Math.hypot(rotX, rotY) * 1.4)
      frontMat.iridescenceThicknessRange = [130 + tiltMag * 90, 440 + tiltMag * 120]
    }
  }

  const dispose = () => {
    alive = false
    fallbackTex.dispose()
    rimMat.dispose()
    frontMat.dispose()
    backMat.dispose()
    selectMat.dispose()
  }

  return { group, frontMat, backMat, selectMesh, updateTiltHighlight, dispose }
}
