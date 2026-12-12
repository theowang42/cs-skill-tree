// 树后面的星尘：几十颗小光点慢慢往上飘，近的大而亮、远的小而暗，偶尔闪一下。只是气氛，不挡操作。
// 画在一张 canvas 上，页面不可见或系统设置了减少动画时停下。
import { useEffect, useRef } from 'react'

const COLORS = ['#4d8dff', '#9775fa', '#1fd1c1', '#f06595', '#f0b429', '#ffffff']

export function Sparks() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let w = 0
    let h = 0
    const dpr = Math.min(2, devicePixelRatio || 1)
    const size = () => {
      const r = canvas.getBoundingClientRect()
      w = r.width
      h = r.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(canvas)
    const n = Math.round(Math.min(90, Math.max(30, (w * h) / 16000)))
    const dots = Array.from({ length: n }, (_, i) => {
      const z = 0.3 + Math.random() * 0.7
      return { x: Math.random(), y: Math.random(), z, vx: (Math.random() - 0.5) * 0.006, vy: -(0.004 + Math.random() * 0.012) * z, phase: Math.random() * 6.28, color: COLORS[i % COLORS.length] }
    })
    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      for (const d of dots) {
        d.x = (d.x + d.vx * dt + 1) % 1
        d.y = (d.y + d.vy * dt + 1) % 1
        const twinkle = 0.55 + 0.45 * Math.sin(now / 900 + d.phase)
        const r = 0.6 + d.z * 1.5
        ctx.globalAlpha = 0.1 + 0.4 * d.z * twinkle
        ctx.fillStyle = d.color
        ctx.shadowColor = d.color
        ctx.shadowBlur = 8 * d.z
        ctx.beginPath()
        ctx.arc(d.x * w, d.y * h, r, 0, 6.2832)
        ctx.fill()
      }
      raf = requestAnimationFrame(frame)
    }
    const run = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      document.removeEventListener('visibilitychange', run)
    }
  }, [])
  return <canvas ref={ref} className="sparks" aria-hidden />
}
