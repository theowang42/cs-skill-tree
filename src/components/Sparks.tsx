// 技能树后面的粒子阵：几千个小黑点排成一个三维的形状慢慢转，见 site/particles.js，和首页共用。
// 页面只挂一个。shape 变了（切页签、打开或收起卡片）就散开再聚成新的形状；别处用 fx 让它鼓一下、炸一圈、朝镜头冲出去。
import { useEffect, useRef } from 'react'
import { createField, SHAPES } from '../../site/particles.js'

let field: ReturnType<typeof createField> | null = null

export const fx = {
  /** 从屏幕上的 (x, y) 炸出 n 颗碎屑，整个阵跟着鼓一下 */
  burst(x: number, y: number, n = 60, power = 1) {
    field?.burst(x, y, n, power)
    field?.pulse(0.35 * power)
  },
  /** 从一个元素的正中炸开 */
  burstAt(el: Element | null | undefined, n = 60, power = 1) {
    if (!el) return
    const r = el.getBoundingClientRect()
    fx.burst(r.left + r.width / 2, r.top + r.height / 2, n, power)
  },
  /** 离开这一页：所有点朝镜头冲出去，冲完再走 */
  leave(href: string) {
    if (!field) return void (location.href = href)
    field.warp().then(() => (location.href = href))
  },
}

/** 第 n 个东西用哪个形状：轮着来 */
export const shapeOf = (n: number) => SHAPES[((n % SHAPES.length) + SHAPES.length) % SHAPES.length]

export function Sparks({ shape }: { shape: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    // 从上一页过来：点从镜头外面飞回来聚好
    const f = createField(ref.current!, { shape, arrive: true, strength: 1.2 })
    field = f
    return () => {
      f.destroy()
      field = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => field?.morph(shape), [shape])
  return <canvas ref={ref} className="sparks" aria-hidden />
}
