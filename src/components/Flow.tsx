// 技能树上的粒子流：点沿着枝条从“你”往外流，绕着节点转。它画的就是进度：
// 两头都点亮的枝条上，一串带尾巴的亮点快速流过；通到“下一步能学”的枝条上，稀一些、慢一些，像在试探；还够不着的枝条上只有几粒不动的微尘。
// 点亮的节点外面有一圈点绕着转，能学的节点外面转得慢、点更少，“你”和岗位徽章各有一圈。
// 画在盖住整棵树的一张 canvas 上，位置每一帧跟着镜头（平移、缩放）算。颜色跟着文字色，深色模式是白点。系统设置了减少动画时画一帧不动的。
import { useEffect, useRef, type RefObject } from 'react'

interface Edge {
  pts: Float32Array
  len: number
  kind: 0 | 1 | 2
  seed: number
}
interface Orb {
  x: number
  y: number
  r: number
  n: number
  speed: number
  seed: number
}

const KIND = { 'e-done': 2, 'e-open': 1, 'e-locked': 0 } as const

export function Flow({ svg, world }: { svg: RefObject<SVGSVGElement | null>; world: RefObject<SVGGElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(2, devicePixelRatio || 1)
    /** 枝条取样很贵：同一条路径（d 没变）只取一次 */
    const samples = new Map<string, { pts: Float32Array; len: number }>()
    let edges: Edge[] = []
    let orbs: Orb[] = []
    let ink = '#111'
    let w = 0
    let h = 0

    // 每隔一会儿从画好的树上读一遍：有哪些枝条、各是什么状态，哪些节点亮着
    const scan = () => {
      const root = svg.current
      if (!root) return
      ink = getComputedStyle(canvas).color || ink
      const r = canvas.getBoundingClientRect()
      if (r.width !== w || r.height !== h) {
        w = r.width
        h = r.height
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      edges = []
      root.querySelectorAll<SVGPathElement>('path.edge').forEach((p, i) => {
        const d = p.getAttribute('d') ?? ''
        let s = samples.get(d)
        if (!s) {
          const len = p.getTotalLength()
          const n = Math.max(6, Math.min(80, Math.round(len / 10)))
          const pts = new Float32Array((n + 1) * 2)
          for (let k = 0; k <= n; k++) {
            const q = p.getPointAtLength((len * k) / n)
            pts[k * 2] = q.x
            pts[k * 2 + 1] = q.y
          }
          s = { pts, len }
          samples.set(d, s)
        }
        const kind = p.classList.contains('e-done') ? KIND['e-done'] : p.classList.contains('e-open') ? KIND['e-open'] : KIND['e-locked']
        edges.push({ ...s, kind, seed: (i * 0.618) % 1 })
      })
      orbs = []
      const at = (g: Element) => {
        const m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(g.getAttribute('transform') ?? '')
        return m ? { x: Number(m[1]), y: Number(m[2]) } : { x: 0, y: 0 }
      }
      root.querySelectorAll<SVGGElement>('g.node').forEach((g, i) => {
        const done = g.classList.contains('s-done')
        if (!done && !g.classList.contains('s-available')) return
        const box = g.querySelector<SVGGraphicsElement>('.box')
        const rr = box ? box.getBBox().width / 2 : 32
        orbs.push({ ...at(g), r: rr + 11, n: done ? 9 : 3, speed: done ? 0.9 : 0.35, seed: i * 1.7 })
      })
      root.querySelectorAll<SVGGElement>('g.tip').forEach((g, i) => orbs.push({ ...at(g), r: 62, n: g.classList.contains('reached') ? 16 : 6, speed: g.classList.contains('reached') ? 0.8 : 0.25, seed: i * 2.3 }))
      const start = root.querySelector<SVGGElement>('g.start')
      if (start) orbs.push({ ...at(start), r: 58, n: 10, speed: 0.5, seed: 0.4 })
    }

    /** 枝条上走到 u（0 到 1）的地方 */
    const along = (e: Edge, u: number, out: { x: number; y: number }) => {
      const n = e.pts.length / 2 - 1
      const f = Math.max(0, Math.min(1, u)) * n
      const i = Math.min(n - 1, Math.floor(f))
      const k = f - i
      out.x = e.pts[i * 2] + (e.pts[i * 2 + 2] - e.pts[i * 2]) * k
      out.y = e.pts[i * 2 + 1] + (e.pts[i * 2 + 3] - e.pts[i * 2 + 1]) * k
    }

    let raf = 0
    let scanned = 0
    const q = { x: 0, y: 0 }
    const frame = (now: number) => {
      if (now - scanned > 350) {
        scanned = now
        scan()
      }
      const g = world.current
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const m = g?.getCTM()
      if (m) {
        const t = calm ? 0 : now / 1000
        const k = m.a
        const dot = (x: number, y: number, r: number, alpha: number) => {
          const sx = x * k + m.e
          const sy = y * k + m.f
          if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) return
          ctx.globalAlpha = alpha
          ctx.beginPath()
          ctx.arc(sx, sy, r, 0, 6.2832)
          ctx.fill()
          // 亮的点外面带一圈晕
          if (alpha > 0.6) {
            ctx.globalAlpha = alpha * 0.16
            ctx.beginPath()
            ctx.arc(sx, sy, r * 3.4, 0, 6.2832)
            ctx.fill()
          }
        }
        ctx.fillStyle = ink
        const size = Math.max(1.5, Math.min(4, k * 3))
        for (const e of edges) {
          if (e.kind === 0) {
            // 够不着的：几粒不动的微尘，轻轻闪
            const n = Math.max(1, Math.round(e.len / 70))
            for (let j = 0; j < n; j++) {
              along(e, (j + 0.5) / n, q)
              dot(q.x, q.y, size * 0.6, 0.1 + 0.08 * Math.sin(t * 1.3 + e.seed * 40 + j * 2.1))
            }
            continue
          }
          const lit = e.kind === 2
          const n = Math.max(1, Math.round(e.len / (lit ? 34 : 70)))
          const v = (lit ? 85 : 30) / e.len
          for (let j = 0; j < n; j++) {
            const u = (t * v + e.seed + j / n) % 1
            // 头亮，后面拖几粒渐淡的尾巴
            const tail = lit ? 7 : 3
            for (let c = 0; c < tail; c++) {
              const uu = u - (c * 4.5) / e.len
              if (uu < 0) break
              along(e, uu, q)
              dot(q.x, q.y, size * (1 - c * 0.11) * (lit ? 1 : 0.7), (lit ? 1 : 0.6) * (1 - c / tail) * Math.min(1, u * 8, (1 - u) * 8))
            }
          }
        }
        for (const o of orbs) {
          for (let j = 0; j < o.n; j++) {
            const a = t * o.speed + o.seed + (j / o.n) * 6.2832
            const rr = o.r + Math.sin(t * 1.7 + j * 1.3 + o.seed) * 2.5
            for (let c = 0; c < 4; c++) dot(o.x + Math.cos(a - c * 0.09) * rr, o.y + Math.sin(a - c * 0.09) * rr, size * (0.75 - c * 0.13), 0.85 * (1 - c / 4))
          }
        }
      }
      raf = calm ? 0 : requestAnimationFrame(frame)
    }
    // 减少动画：不流动，隔一会儿重画一帧不动的（跟上镜头和进度）
    const still = calm ? setInterval(() => frame(performance.now()), 300) : 0
    const run = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden && !calm) raf = requestAnimationFrame(frame)
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(still)
      document.removeEventListener('visibilitychange', run)
    }
  }, [svg, world])
  return <canvas ref={ref} className="flow" aria-hidden />
}
