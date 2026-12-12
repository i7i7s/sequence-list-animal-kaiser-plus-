import * as THREE from 'three'
import { RARITY } from '@/lib/look'
import type { Card } from '@/lib/predictor'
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

  // Sinar arena radial tipis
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

  // Bingkai foil emas ganda
  ctx.strokeStyle = '#facc15'
  ctx.lineWidth = 14
  ctx.strokeRect(24, 24, 464, 698)
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)'
  ctx.lineWidth = 4
  ctx.strokeRect(42, 42, 428, 662)

  // Emblem tengah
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

  // Garis foil diagonal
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

  // Bingkai
  ctx.strokeStyle = '#161412'
  ctx.lineWidth = 18
  ctx.strokeRect(18, 18, 476, 710)

  // Pita kelangkaan atas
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

  // Inisial besar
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

  // Panel nama bawah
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

/** Muat tekstur kartu resmi lewat proxy same-origin agar aman di WebGL tanpa CORS error. */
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
      tex.anisotropy = 4
      tex.needsUpdate = true
      resolve(tex)
    }
    img.onerror = () => resolve(null)
    img.src = url
  })

  texCache.set(url, promise)
  return promise
}

/** Muat gambar punggung kartu asli Animal Kaiser Plus+ dari aset lokal (public/art/card-back.jpg). */
export function loadCardBackTexture(): Promise<THREE.Texture | null> {
  return loadOfficialCardTexture(CARD_BACK_URL)
}

export interface ArcadeCardHandle {
  group: THREE.Group
  frontMat: THREE.MeshPhysicalMaterial
  backMat: THREE.MeshPhysicalMaterial
  selectMesh: THREE.Mesh
  dispose: () => void
}

/** Bangun objek kartu 3D berbingkai metalik bevel dengan permukaan foil depan + punggung asli AK+. */
export function createArcadeCardMesh(card: Pick<Card, 'code' | 'name' | 'rarity'>, artUrl?: string): ArcadeCardHandle {
  const group = new THREE.Group()

  const fallbackTex = createFallbackCardTexture(card)
  const holoMap = getHoloRoughnessTexture()
  const rimMat = new THREE.MeshStandardMaterial({
    color: rarityAccentHex(card.rarity),
    metalness: 0.82,
    roughness: 0.24,
  })
  const rimMesh = new THREE.Mesh(getRimGeometry(), rimMat)
  group.add(rimMesh)

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: fallbackTex,
    roughness: 0.34,
    metalness: 0.14,
    roughnessMap: holoMap,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
    reflectivity: 0.9,
  })
  const frontMesh = new THREE.Mesh(getFaceGeometry(), frontMat)
  frontMesh.position.z = CARD_DEPTH / 2 + 0.017
  group.add(frontMesh)

  const backMat = new THREE.MeshPhysicalMaterial({
    map: getCardBackTexture(),
    roughness: 0.42,
    metalness: 0.16,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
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
  if (artUrl) {
    loadOfficialCardTexture(artUrl).then((tex) => {
      if (!alive || !tex) return
      frontMat.map = tex
      frontMat.needsUpdate = true
    })
  }
  loadCardBackTexture().then((tex) => {
    if (!alive || !tex) return
    backMat.map = tex
    backMat.needsUpdate = true
  })

  const dispose = () => {
    alive = false
    fallbackTex.dispose()
    rimMat.dispose()
    frontMat.dispose()
    backMat.dispose()
    selectMat.dispose()
  }

  return { group, frontMat, backMat, selectMesh, dispose }
}
