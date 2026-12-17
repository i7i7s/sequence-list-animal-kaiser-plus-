import { useEffect, useRef } from 'react'
import { useSettings } from '@/lib/settings'
import { subscribeFx, type ArcadeFxEvent } from '@/lib/three/fxBus'

interface Particle2D {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  rot: number
  vRot: number
  gravity: number
  age: number
  maxAge: number
  color: string
  mode: 'coin' | 'shard' | 'ring'
}

/**
 * Lapisan efek visual Canvas 2D ringan tanpa konteks WebGL permanen.
 * Loop animasi berjalan hanya saat partikel aktif dan berhenti otomatis ketika selesai atau preferensi gerak dikurangi.
 */
export function ArcadeFxOverlay3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { effectiveReducedMotion, effectiveGraphicsQuality } = useSettings()
  const disabled = effectiveReducedMotion || effectiveGraphicsQuality === 'low'

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || disabled) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const active: Particle2D[] = []
    let raf = 0
    let lastTime = 0
    let width = window.innerWidth || 360
    let height = window.innerHeight || 640

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth || 360
      height = window.innerHeight || 640
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const push = (p: Particle2D) => {
      active.push(p)
      if (!raf) {
        lastTime = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    const spawn = (event: ArcadeFxEvent) => {
      if (document.hidden) return
      const cx = width * 0.5
      const cy = height * 0.52

      if (event.type === 'coin') {
        const tint = event.color ?? '#f59e0b'
        for (let i = 0; i < 6; i++) {
          const offset = (i - 2.5) * 34
          push({
            x: cx + offset,
            y: height * 0.78,
            vx: offset * 1.4 + (Math.random() - 0.5) * 70,
            vy: -360 - Math.random() * 140,
            size: 13 + Math.random() * 5,
            rot: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 10,
            gravity: 680,
            age: 0,
            maxAge: 0.9 + Math.random() * 0.25,
            color: i % 2 === 0 ? '#f59e0b' : tint,
            mode: 'coin',
          })
        }
      } else if (event.type === 'lock') {
        const accent = event.color || '#f59e0b'
        for (let r = 0; r < 2; r++) {
          push({
            x: cx,
            y: cy,
            vx: 0,
            vy: 0,
            size: 28,
            rot: 0,
            vRot: 0,
            gravity: 0,
            age: -r * 0.12,
            maxAge: 0.85,
            color: r === 0 ? '#f59e0b' : accent,
            mode: 'ring',
          })
        }
        for (let i = 0; i < 20; i++) {
          const ang = (i / 20) * Math.PI * 2 + Math.random() * 0.2
          const spd = 160 + Math.random() * 220
          push({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 90,
            size: 7 + Math.random() * 6,
            rot: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 12,
            gravity: 340,
            age: 0,
            maxAge: 1.05 + Math.random() * 0.3,
            color: i % 3 === 0 ? '#f59e0b' : i % 3 === 1 ? accent : '#fff3d1',
            mode: 'shard',
          })
        }
      } else if (event.type === 'refill') {
        for (let i = 0; i < 12; i++) {
          push({
            x: width * 0.18 + (i / 11) * (width * 0.64),
            y: height * 0.18,
            vx: 85 + (Math.random() - 0.5) * 40,
            vy: 140 + Math.random() * 120,
            size: 11,
            rot: Math.random() * Math.PI,
            vRot: 8,
            gravity: 420,
            age: -i * 0.02,
            maxAge: 0.85,
            color: i % 2 === 0 ? '#f59e0b' : '#dc4c4c',
            mode: 'coin',
          })
        }
      } else if (event.type === 'pick') {
        push({
          x: cx,
          y: cy,
          vx: 0,
          vy: 0,
          size: 20,
          rot: 0,
          vRot: 0,
          gravity: 0,
          age: 0,
          maxAge: 0.38,
          color: event.color ?? '#f59e0b',
          mode: 'ring',
        })
      } else if (event.type === 'mismatch') {
        for (let i = 0; i < 14; i++) {
          push({
            x: cx + (Math.random() - 0.5) * 220,
            y: cy * 0.65 + Math.random() * 60,
            vx: (Math.random() - 0.5) * 180,
            vy: 80 + Math.random() * 160,
            size: 8 + Math.random() * 5,
            rot: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 12,
            gravity: 560,
            age: 0,
            maxAge: 0.8,
            color: i % 2 === 0 ? '#dc4c4c' : '#843e46',
            mode: 'shard',
          })
        }
      } else if (event.type === 'page') {
        push({
          x: cx,
          y: height * 0.4,
          vx: 0,
          vy: 0,
          size: 26,
          rot: 0,
          vRot: 0,
          gravity: 0,
          age: 0,
          maxAge: 0.32,
          color: '#f59e0b',
          mode: 'ring',
        })
      }
    }

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now
      ctx.clearRect(0, 0, width, height)

      for (let i = active.length - 1; i >= 0; i--) {
        const p = active[i]
        p.age += dt
        if (p.age < 0) continue
        const t = p.age / p.maxAge
        if (t >= 1) {
          active.splice(i, 1)
          continue
        }

        p.vy += p.gravity * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += p.vRot * dt

        const alpha = p.mode === 'ring' ? (1 - t) * 0.72 : t > 0.65 ? (1 - t) / 0.35 : 1
        ctx.save()
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha))

        if (p.mode === 'ring') {
          const ease = 1 - Math.pow(1 - t, 3)
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size + ease * 150, 0, Math.PI * 2)
          ctx.strokeStyle = p.color
          ctx.lineWidth = Math.max(1.5, 4 * (1 - t))
          ctx.stroke()
        } else if (p.mode === 'coin') {
          ctx.translate(p.x, p.y)
          ctx.rotate(p.rot * 0.25)
          const squashX = 0.4 + Math.abs(Math.cos(p.rot)) * 0.6
          ctx.scale(squashX, 1)
          ctx.beginPath()
          ctx.arc(0, 0, p.size, 0, Math.PI * 2)
          ctx.fillStyle = p.color
          ctx.fill()
          ctx.lineWidth = 2
          ctx.strokeStyle = '#fff3d1'
          ctx.stroke()
        } else {
          ctx.translate(p.x, p.y)
          ctx.rotate(p.rot)
          ctx.fillStyle = p.color
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size)
        }
        ctx.restore()
      }

      if (active.length > 0) {
        raf = requestAnimationFrame(tick)
      } else {
        raf = 0
        ctx.clearRect(0, 0, width, height)
      }
    }

    const unsub = subscribeFx(spawn)
    return () => {
      unsub()
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [disabled])

  if (disabled) return null
  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 h-full w-full" />
}
