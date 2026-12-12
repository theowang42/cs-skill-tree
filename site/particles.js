// 粒子阵：几千个小黑点在三维空间里排成一个形状（球、波浪、环面、双螺旋、星系、点阵、土星环，或者外面给的任意一堆点），慢慢转。
// 换页面、切页签、打开详情时，全部散开再聚成另一个形状（morph）；热度高时一部分点像火星一样往上飘（heat），挨得近的点之间可以连细线（web）；点亮技能时整个阵鼓一下（pulse），并从那一点炸出一圈碎屑（burst）；
// 离开页面时所有点朝镜头冲过来（warp），到下一页再从外面飞回来聚好。鼠标移动时整个阵跟着偏转，靠近的点让开。
// 首页和技能树共用这一个文件：首页直接 <script type="module"> 引它，技能树由打包工具带进去。只用一种颜色，画在一张铺满屏幕、垫在内容后面的 canvas 上。
// 颜色跟着 canvas 的文字颜色走（浅色模式黑点，深色模式白点），也可以用 tint 指定（首页用岗位所在方向的颜色）。
// 系统设置了减少动画时不飞、不抖、不炸：点直接在位置上，只在形状变了时换一下。

export const SHAPES = ['wave', 'sphere', 'torus', 'helix', 'galaxy', 'lattice', 'saturn']
// 另有一个不在轮换里的 'dust'：没有形状，一片有远有近的微尘，给技能树当底

const TAU = Math.PI * 2
/** 每个形状：第 i 个点（一共 n 个）放在哪，单位大约是 -1 到 1。rnd 是固定种子的随机数，同一个形状每次都一样 */
const BUILD = {
  dust(i, n, rnd) {
    return [(rnd() * 2 - 1) * 3.4, (rnd() * 2 - 1) * 2.2, rnd() * 3.4 - 1]
  },
  sphere(i, n, rnd) {
    const y = 1 - (2 * (i + 0.5)) / n
    const r = Math.sqrt(1 - y * y)
    const a = i * 2.39996323
    const k = i % 5 ? 1 : 0.55 + rnd() * 0.25 // 里面再套一层稀一点的
    return [Math.cos(a) * r * k, y * k, Math.sin(a) * r * k]
  },
  wave(i, n) {
    const side = Math.ceil(Math.sqrt(n))
    const x = ((i % side) / (side - 1)) * 2 - 1
    const z = (Math.floor(i / side) / (side - 1)) * 2 - 1
    return [x * 1.9, 0.35, z * 1.9]
  },
  torus(i, n, rnd) {
    const u = (i / n) * TAU * 55
    const v = (i / n) * TAU
    const r = 0.36 + (rnd() - 0.5) * 0.05
    return [(0.95 + r * Math.cos(u)) * Math.cos(v), r * Math.sin(u), (0.95 + r * Math.cos(u)) * Math.sin(v)]
  },
  helix(i, n, rnd) {
    const t = i / n
    const a = t * TAU * 5
    const strand = i % 3
    // 两条主链，第三份点是连着它们的横档
    if (strand === 2) {
      const k = rnd() * 2 - 1
      const b = Math.round(t * 60) / 60
      return [Math.cos(b * TAU * 5) * 0.5 * k, (b - 0.5) * 2.6, Math.sin(b * TAU * 5) * 0.5 * k]
    }
    const s = strand ? Math.PI : 0
    return [Math.cos(a + s) * 0.5 + (rnd() - 0.5) * 0.04, (t - 0.5) * 2.6, Math.sin(a + s) * 0.5 + (rnd() - 0.5) * 0.04]
  },
  galaxy(i, n, rnd) {
    const r = Math.pow(rnd(), 0.6) * 1.5
    const arm = (i % 4) * (TAU / 4)
    const a = arm + r * 2.6 + (rnd() - 0.5) * 0.5 * (1.6 - r)
    return [Math.cos(a) * r, (rnd() - 0.5) * 0.22 * (1.6 - r), Math.sin(a) * r]
  },
  lattice(i, n) {
    const side = Math.ceil(Math.cbrt(n))
    const g = (k) => (k / (side - 1)) * 2 - 1
    return [g(i % side) * 0.95, g(Math.floor(i / side) % side) * 0.95, g(Math.floor(i / (side * side))) * 0.95]
  },
  saturn(i, n, rnd) {
    if (i % 2) {
      const a = rnd() * TAU
      const r = 1.05 + rnd() * 0.6
      return [Math.cos(a) * r, (rnd() - 0.5) * 0.03, Math.sin(a) * r]
    }
    const y = 1 - (2 * (i + 0.5)) / n
    const r = Math.sqrt(1 - y * y)
    const a = i * 2.39996323
    return [Math.cos(a) * r * 0.62, y * 0.62, Math.sin(a) * r * 0.62]
  },
}

/** 固定种子的随机数 */
function seeded(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

/**
 * 在 canvas 上开一个粒子阵。
 * shape：一开始的形状；arrive：一开始点都在镜头外面，飞回来聚好（接上一页的 warp）；strength：整体浓淡，0 到 1；
 * control：不自己转，朝哪边由 aim / spinTo / nudge 说了算（首页）；
 * center：阵的中心在屏幕高度的几分之几；scale：阵的半径是屏幕短边的几分之几；web：挨得近的点之间连细线
 */
export function createField(canvas, { shape = 'sphere', arrive = false, strength = 1, control = false, center = 0.5, scale = 0.4, web = false } = {}) {
  const ctx = canvas.getContext('2d')
  const off = { live: false, morph() {}, pulse() {}, burst() {}, warp: () => Promise.resolve(), destroy() {}, spinTo() {}, nudge() {}, aim() {}, shape() {}, heat() {}, place() {}, tint() {}, onFrame() {} }
  if (!ctx) return off
  /** 减少动画：一切直接到位 */
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  let ink = '#111'
  const readInk = () => {
    ink = getComputedStyle(canvas).color || '#111'
  }
  readInk()
  let inkAt = 0
  /** 外面指定的颜色（不指定就用文字色）和位置（不指定就在屏幕中间） */
  let tint = ''
  let placed = null

  let w = 0
  let h = 0
  const dpr = Math.min(2, devicePixelRatio || 1)
  const size = () => {
    w = innerWidth
    h = innerHeight
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  size()
  addEventListener('resize', size)

  // 屏幕越大点越多；手机少一些，省电
  const N = Math.round(Math.min(9000, Math.max(1800, (w * h) / 150)))
  const pos = new Float32Array(N * 3)
  const target = new Float32Array(N * 3)
  /** 每个点自己的脾气：聚拢得快慢、抖动的相位 */
  const speed = new Float32Array(N)
  const phase = new Float32Array(N)
  const rnd = seeded(7)
  for (let i = 0; i < N; i++) {
    speed[i] = 1.2 + rnd() * 3.2
    phase[i] = rnd() * TAU
  }
  /** 第 i 个点去形状里的第几个位置：打乱过，变形时满屏交错着飞 */
  const order = Array.from({ length: N }, (_, i) => i)
  const shuffle = () => {
    for (let i = N - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
  }
  let current = ''
  const setTargets = (name) => {
    current = BUILD[name] ? name : 'sphere'
    const r = seeded(11)
    shuffle()
    for (let i = 0; i < N; i++) {
      const p = BUILD[current](order[i], N, r)
      target.set(p, i * 3)
    }
  }
  /** 全部扔到镜头外面一圈：warp 的终点，也是 arrive 的起点 */
  const scatter = (into) => {
    for (let i = 0; i < N; i++) {
      const a = Math.random() * TAU
      const r = 2.5 + Math.random() * 5
      into[i * 3] = Math.cos(a) * r
      into[i * 3 + 1] = Math.sin(a) * r
      into[i * 3 + 2] = -1.9 + Math.random() * 0.6
    }
  }
  /** 聚成外面给的一堆点（xyz 连着排的数组）；key 用来认是不是同一堆 */
  const setPoints = (pts, key) => {
    current = 'points:' + key
    const m = pts.length / 3
    shuffle()
    for (let i = 0; i < N; i++) {
      const j = (order[i] % m) * 3
      target[i * 3] = pts[j]
      target[i * 3 + 1] = pts[j + 1]
      target[i * 3 + 2] = pts[j + 2]
    }
  }
  setTargets(shape)
  if (arrive && !calm) scatter(pos)
  else pos.set(target)

  let mx = -1e4
  let my = -1e4
  let tiltX = 0
  let tiltY = 0
  const onMove = (e) => {
    mx = e.clientX
    my = e.clientY
  }
  addEventListener('pointermove', onMove)

  /** 鼓一下：0 到 1，慢慢落回去 */
  let shock = 0
  /** 热度 0 到 1：越高，越多的点像火星一样从原位往上飘 */
  let heat = 0
  let heatNow = 0
  /** 连线用：前 K 个点这一帧画在哪 */
  const K = web ? Math.min(N, 260) : 0
  const sx_ = new Float32Array(K)
  const sy_ = new Float32Array(K)
  /** 朝镜头冲：warp 时加快聚拢 */
  let rush = 1
  let spin = 0
  // control 模式：现在朝哪（yaw 绕竖轴，pitch 前后倾），要转到哪
  let yaw = 0
  let pitch = 0
  let wantYaw = 0
  let wantPitch = 0
  /** 每一帧画完粒子后叫一次：给一个把三维点投到屏幕上的函数 */
  let frameHook = null
  const bits = []

  let raf = 0
  let last = performance.now()
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const t = now / 1000
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (now - inkAt > 1000) {
      inkAt = now
      readInk()
    }
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = ctx.strokeStyle = tint || ink

    if (control) {
      // 走近的那条路转过去
      let d = (wantYaw - yaw) % TAU
      if (d > Math.PI) d -= TAU
      if (d < -Math.PI) d += TAU
      yaw += d * (calm ? 1 : Math.min(1, dt * 5))
      pitch += (wantPitch - pitch) * (calm ? 1 : Math.min(1, dt * 5))
    } else if (!calm) spin += dt * 0.11
    // 鼠标在屏幕哪边，整个阵就往哪边偏一点
    const wantY = calm || mx < 0 ? 0 : (mx / w - 0.5) * 0.7
    const wantX = calm || my < 0 ? 0 : (my / h - 0.5) * 0.45
    tiltY += (wantY - tiltY) * Math.min(1, dt * 2.5)
    tiltX += (wantX - tiltX) * Math.min(1, dt * 2.5)
    shock *= Math.pow(0.04, dt)
    const ay = control ? yaw + tiltY * 0.25 : spin + tiltY
    const ax = control ? pitch + tiltX * 0.25 : -0.32 + tiltX
    const cy = Math.cos(ay)
    const sy = Math.sin(ay)
    const cx = Math.cos(ax)
    const sx = Math.sin(ax)
    const R = placed ? placed.r : Math.min(w, h) * scale
    const ox = placed ? placed.x : w / 2
    const oy = placed ? placed.y : h * center
    heatNow += (heat - heatNow) * Math.min(1, dt * 2)
    const waving = current === 'wave'

    for (let i = 0; i < N; i++) {
      const k = i * 3
      const ease = calm ? 1 : Math.min(1, dt * speed[i] * rush)
      let tx = target[k]
      let ty = target[k + 1]
      const tz = target[k + 2]
      // 波浪自己会动：两道正弦叠在一起
      if (waving && !calm) ty += Math.sin(tx * 2.6 + t * 0.9) * 0.16 + Math.cos(tz * 3.1 + t * 0.7) * 0.13
      pos[k] += (tx - pos[k]) * ease
      pos[k + 1] += (ty - pos[k + 1]) * ease
      pos[k + 2] += (tz - pos[k + 2]) * ease

      // 抖一点，鼓起来时按各自的相位往外撑
      const puff = 1 + shock * (0.18 + 0.3 * Math.sin(phase[i] * 3))
      let x0 = pos[k] * puff + (calm ? 0 : Math.sin(t * 0.6 + phase[i]) * 0.012)
      let y0 = pos[k + 1] * puff + (calm ? 0 : Math.cos(t * 0.5 + phase[i]) * 0.012)
      const z0 = pos[k + 2] * puff
      // 火星：一部分点从原位往上飘，越飘越淡，到头再从原位出发
      let fade = 1
      if (!calm && i % 20 < heatNow * 4) {
        const u = (t * 0.1 * speed[i] + phase[i]) % 1
        y0 -= u * (0.35 + heatNow * 0.55)
        x0 += Math.sin(u * 7 + phase[i]) * 0.07 * u
        fade = 1 - u
      }
      if (i < K) sx_[i] = -1e5
      // 绕竖轴转，再往前倾一点
      const x1 = x0 * cy - z0 * sy
      const z1 = x0 * sy + z0 * cy
      const y2 = y0 * cx - z1 * sx
      const z2 = y0 * sx + z1 * cx
      const depth = 2.6 + z2
      if (depth < 0.15) continue
      const s = 2.6 / depth
      let px = ox + x1 * R * s
      let py = oy + y2 * R * s
      if (px < -20 || px > w + 20 || py < -20 || py > h + 20) continue
      // 鼠标附近的点让开
      const dx = px - mx
      const dy = py - my
      const m = dx * dx + dy * dy
      if (!calm && m < 8100 && m > 1) {
        const q = Math.sqrt(m)
        const f = ((90 - q) / 90) * 26
        px += (dx / q) * f
        py += (dy / q) * f
      }
      // 近的大而浓，远的小而淡
      const d = Math.min(1.6, s)
      const al = Math.min(0.85, (0.1 + 0.34 * (d - 0.55)) * strength * (1 + shock)) * fade
      const sz = 0.7 + d * 1.15
      ctx.globalAlpha = al
      ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz)
      // 每隔几个点带一圈淡淡的晕
      if (i % 11 === 0) {
        ctx.globalAlpha = al * 0.16
        ctx.beginPath()
        ctx.arc(px, py, sz * 2.6, 0, TAU)
        ctx.fill()
      }
      if (i < K && fade === 1) {
        sx_[i] = px
        sy_[i] = py
      }
    }
    // 挨得近的点连一条细线，越近越实
    if (K) {
      ctx.lineWidth = 0.6
      // 多近算近：跟着阵的大小走，阵小了线也短
      const near = Math.pow(Math.min(50, R * 0.15), 2)
      for (let a = 1; a < K; a++) {
        const ax_ = sx_[a]
        if (ax_ < -1e4) continue
        const ay_ = sy_[a]
        for (let b = 0; b < a; b++) {
          const dx = sx_[b] - ax_
          const dy = sy_[b] - ay_
          const m = dx * dx + dy * dy
          if (m > near) continue
          ctx.globalAlpha = (1 - m / near) * 0.3 * strength
          ctx.beginPath()
          ctx.moveTo(ax_, ay_)
          ctx.lineTo(sx_[b], sy_[b])
          ctx.stroke()
        }
      }
    }

    if (frameHook) {
      ctx.globalAlpha = 1
      frameHook(ctx, (x, y, z) => {
        const x1 = x * cy - z * sy
        const z1 = x * sy + z * cy
        const y2 = y * cx - z1 * sx
        const z2 = y * sx + z1 * cx
        const s = 2.6 / (2.6 + z2)
        return { x: ox + x1 * R * s, y: oy + y2 * R * s, s, z: z2 }
      })
      ctx.fillStyle = ctx.strokeStyle = tint || ink
    }

    // 炸出来的碎屑：带一截尾巴，受一点重力
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i]
      const px = p.x
      const py = p.y
      p.vx *= 1 - 2.4 * dt
      p.vy = p.vy * (1 - 2.4 * dt) + 240 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.life -= p.k * dt
      if (p.life <= 0) {
        bits.splice(i, 1)
        continue
      }
      ctx.globalAlpha = Math.min(1, p.life * 1.5)
      ctx.lineWidth = p.r
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r * Math.max(0.3, p.life), 0, TAU)
      ctx.fill()
    }
    // 冲击波：一圈细线往外扩
    for (let i = rings.length - 1; i >= 0; i--) {
      const g = rings[i]
      g.r += g.v * dt
      g.life -= dt * 1.3
      if (g.life <= 0) {
        rings.splice(i, 1)
        continue
      }
      ctx.globalAlpha = g.life * 0.5
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(g.x, g.y, g.r, 0, TAU)
      ctx.stroke()
    }
    raf = requestAnimationFrame(frame)
  }
  const rings = []
  const run = () => {
    cancelAnimationFrame(raf)
    if (!document.hidden) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }
  run()
  document.addEventListener('visibilitychange', run)

  return {
    live: true,
    calm,
    /** 现在点的颜色，给 onFrame 里自己画线用 */
    get ink() {
      return ink
    },
    /** 转到让 (x, y, z) 这一点正对镜头 */
    spinTo(x, y, z) {
      wantYaw = Math.atan2(x, z) + Math.PI
      wantPitch = Math.atan2(-y, Math.hypot(x, z))
    },
    /** 拖着转 */
    nudge(dYaw, dPitch) {
      wantYaw += dYaw
      wantPitch = Math.max(-1.3, Math.min(1.3, wantPitch + dPitch))
      yaw = wantYaw
      pitch = wantPitch
    },
    /** 直接说朝哪：慢慢转过去 */
    aim(y, p) {
      wantYaw = y
      wantPitch = p
    },
    /** 散开再聚成外面给的一堆点 */
    shape(pts, key) {
      if (current !== 'points:' + key) setPoints(pts, key)
    },
    onFrame(cb) {
      frameHook = cb
    },
    /** 散开再聚成另一个形状 */
    morph(name) {
      if (name !== current) setTargets(name)
    },
    /** 把阵挪到屏幕上的 (x, y)，半径 r 像素；不传就回屏幕中间 */
    place(x, y, r) {
      placed = x === undefined ? null : { x, y, r }
    },
    /** 点用什么颜色；空字符串就跟文字色 */
    tint(c) {
      tint = c || ''
    },
    /** 热度：0 到 1 */
    heat(v) {
      heat = Math.max(0, Math.min(1, v))
    },
    /** 整个阵鼓一下 */
    pulse(amount = 1) {
      if (!calm) shock = Math.min(1.6, shock + amount)
    },
    /** 从屏幕上的 (x, y) 炸出 n 颗碎屑和一圈冲击波 */
    burst(x, y, n = 60, power = 1) {
      if (calm) return
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU
        const v = (70 + Math.random() * 330) * power
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * power, life: 1, k: 0.8 + Math.random(), r: 1 + Math.random() * 2.6 })
      }
      rings.push({ x, y, r: 12, v: 260 * power, life: 1 }, { x, y, r: 4, v: 150 * power, life: 0.8 })
    },
    /** 所有点朝镜头冲出去，大约半秒后完成：离开这一页时用 */
    warp() {
      if (calm) return Promise.resolve()
      scatter(target)
      rush = 2.2
      return new Promise((done) => setTimeout(done, 480))
    },
    destroy() {
      cancelAnimationFrame(raf)
      removeEventListener('resize', size)
      removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', run)
    },
  }
}
