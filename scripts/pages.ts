// 静态页面：首页、每个技能一页、每个职业一页，加 sitemap。
// 技能树本身是单页应用（在 /tree/），搜索引擎看不到里面的内容；这些页面是写死的 HTML，
// 让人能搜到“Docker 怎么学”“大模型算法工程师要学什么”，也方便把单个技能、单个职业分享出去。
// 同一个意思只有一个页面：职业页打开就是这个职业的天赋树，技能页打开就是它所在领域的树，这个技能的卡片已经打开。
// HTML 里写好同样的内容给搜索引擎，技能树的脚本加载后接管整页。
//
// 用法：npm run build 在 vite 打包完技能树之后跑这个，写进 dist/。
// renderSite() 只返回 { 路径: 内容 }，不碰磁盘，测试直接用它。
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Roadmap, Sub } from '../src/types.ts'
import { ICONS } from '../src/generated/icons.ts'
import { Tree } from '../src/lib/tree.ts'
import { hexPath, layoutTree, NODE_R, subNodeId, TIP_R } from '../src/lib/layout.ts'
import { ROUTE_KEY, SEEN_KEY } from '../src/lib/route.ts'

/** site/ 里那几个共用文件（样式、粒子阵）的版本号：内容一变就变，拼在引用它们的地址后面。
 *  不带的话浏览器会拿着缓存里的旧样式、旧脚本配新页面，页面就坏了 */
const SITE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'site')
const V = readdirSync(SITE_DIR).sort().reduce((h, f) => h.update(readFileSync(join(SITE_DIR, f))), createHash('sha1')).digest('hex').slice(0, 8)

export const SITE = 'https://theowang42.github.io/cs-skill-tree/'
const REPO = 'https://github.com/theowang42/cs-skill-tree'
const NAME = 'CS 技能树'
/** 和技能树存进度用的是同一个地方，首页点亮的进了树里也在 */
const PROGRESS_KEY = 'cs-skill-tree:progress:v1'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function icon(name: string, size = 24): string {
  const spec = ICONS[name]
  if (!spec) return ''
  if (spec.kind === 'lucide') return renderToStaticMarkup(createElement(spec.Icon, { width: size, height: size, strokeWidth: 1.7, absoluteStrokeWidth: true, 'aria-hidden': true }))
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${spec.path}" fill="currentColor"/></svg>`
}

interface Page {
  /** 相对站点根的目录，'' 是首页 */
  path: string
  title: string
  description: string
  body: string
  /** 面包屑（给搜索引擎）：[名字, 相对根的路径] */
  crumbs?: [string, string][]
  /** 技能树的脚本和样式：有它时 body 是技能树的挂载点，不要站点的页头页脚 */
  app?: string
}

function layout(p: Page): string {
  const root = p.path ? '../'.repeat(p.path.split('/').filter(Boolean).length) : './'
  const url = SITE + p.path
  const ld = p.crumbs
    ? `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: p.crumbs.map(([n, h], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + h })),
      })}</script>`
    : ''
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}og.jpg">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#101010" media="(prefers-color-scheme: dark)">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect x='15' y='15' width='70' height='70' rx='8' fill='%23111'/></svg>">
${p.app === undefined ? `<link rel="stylesheet" href="${root}site.css?v=${V}">` : `${p.app}\n<link rel="preload" href="${root}tree/data/roadmap.json" as="fetch" crossorigin>`}
${ld}
</head>
<body>
${p.app === undefined ? site(root, p.body) : `<div id="root"><div class="boot">加载中</div><div class="seo">\n${p.body}\n</div></div>`}
</body>
</html>
`
}

/** 站点的页头、正文、页脚 */
const site = (root: string, body: string) => `<header class="top">
  <a class="logo" href="${root}"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>${NAME}</a>
</header>
<main>
${body}
</main>
<footer class="foot">
  <p><a href="${root}tree/">全部技能</a></p>
  <p>免费，不用注册。进度只存在你自己的浏览器里，不收集任何数据。</p>
  <p>内容开源在 <a href="${REPO}">GitHub</a>，哪里写得不对，欢迎直接改。课程主要参考 <a href="https://csdiy.wiki/">csdiy.wiki</a>。</p>
</footer>`

/** app：技能树打包出来的脚本和样式标签，职业页和技能页要用 */
export function renderSite(rm: Roadmap, app = ''): Map<string, string> {
  const skills = new Map(rm.skills.map((s) => [s.id, s]))
  const subs = new Map(rm.subs.map((s) => [s.id, s]))
  const areas = new Map(rm.areas.map((a) => [a.id, a]))
  const sk = (id: string) => skills.get(id)!
  const out = new Map<string, string>()
  const put = (p: Page) => out.set(p.path + 'index.html', layout(p))

  const tree = new Tree(rm)
  /** 首页的小树：一个职业的天赋树，只画形状，从“你”往上一节一节长出来（离“你”越远越晚） */
  const miniTree = (c: Sub, side: boolean) => {
    const l = layoutTree(tree, { career: c.id })
    // 小树不写名字，层和层之间压紧一点（K）；横着的就是把往上长的整棵转 90°：往上变成往右，图标不转
    const K = 0.55
    const P = (x: number, y: number) => (side ? [-y * K, x] : [x, y * K]).map(Math.round)
    const { minX, maxX } = l.bounds
    const [minY, maxY] = [l.bounds.minY * K, l.bounds.maxY * K]
    const [vx, vy, vw, vh] = (side ? [-maxY, minX, maxY - minY, maxX - minX] : [minX, minY, maxX - minX, maxY - minY]).map(Math.round)
    const at = (id: string) => l.nodes.get(id)!
    const delay = (y: number) => `style="animation-delay:${Math.round(-y * 0.55)}ms"`
    const move = (x: number, y: number) => `transform="translate(${P(x, y).join(',')})"`
    // 小树没有名字，枝条直接连到节点中心（节点是白底，盖住线头）：父节点往前一点拐过去，再到孩子
    const edges = l.edges.map((e) => {
      const a = e.from === 'root' ? { x: 0, y: 0 } : at(e.from)
      const b = at(e.to)
      const pts = a.x === b.x ? [[a.x, a.y], [b.x, b.y]] : [[a.x, a.y], [a.x, a.y - 80], [b.x, a.y - 80], [b.x, b.y]]
      const d = 'M' + pts.map(([x, y]) => P(x, y).join(',')).join(' L')
      return `<path class="e" pathLength="1" d="${d}" ${delay(b.y)}/>`
    }).join('')
    const nodes = [...tree.closures.get(c.id)!].map((id) => {
      const { x, y } = at(id)
      const shape = sk(id).language ? `<path d="${hexPath(NODE_R + 2)}"/>` : `<circle r="${NODE_R}"/>`
      return `<g class="n" data-s="${id}" ${move(x, y)}><g ${delay(y)}>${shape}<use href="#i-${id}" x="-15" y="-15" width="30" height="30"/></g></g>`
    }).join('')
    const t = at(subNodeId(c.id))
    return `<svg class="${side ? 'side' : 'up'}" viewBox="${vx} ${vy} ${vw} ${vh}" aria-hidden="true">${edges}${nodes}<g class="n tip" ${move(t.x, t.y)}><g ${delay(t.y)}><circle r="${TIP_R}"/><circle r="${TIP_R - 7}"/><g transform="translate(-20,-20) scale(1.67)">${icon(c.icon)}</g></g></g><circle class="you" r="16"/></svg>`
  }

  /**
   * 首页岗位的先后：近几年招聘需求涨得越多越靠前（2023 年以来），和每个岗位需求的走向。参考 LinkedIn、Indeed 的招聘数据：
   * AI 工程师、机器学习涨得最多，软件开发总体还没回到 2020 年但在回暖，测试在减少；没有数据的岗位是估的
   */
  const GROWTH: [id: string, trend: '大涨' | '上涨' | '回暖' | '持平' | '下滑'][] = [
    ['ai-app', '大涨'], ['ml-algo', '大涨'], ['llm-algo', '大涨'], ['inference', '大涨'], ['embodied', '大涨'], ['security', '上涨'], ['data', '上涨'],
    ['ai4s', '上涨'], ['sre', '持平'], ['autodrive', '持平'], ['distributed-eng', '持平'], ['quant', '持平'], ['systems-eng', '持平'], ['backend', '回暖'], ['product-eng', '持平'],
    ['data-analyst', '持平'], ['gamedev', '下滑'], ['mobile', '下滑'], ['frontend', '下滑'], ['test-dev', '下滑'],
  ]
  const ARROW = { 大涨: '↑↑', 上涨: '↑', 回暖: '↑', 持平: '→', 下滑: '↓' }
  const missing = rm.subs.filter((c) => !GROWTH.some(([id]) => id === c.id)).map((c) => c.id)
  if (missing.length) throw new Error(`首页的 GROWTH 里还没排这些职业：${missing.join('、')}`)
  /** 岗位的几个维度，都是从技能树里算出来的：最长要连着学几层（前置链），有几个技能只有它要学 */
  const LEVEL = { 下滑: 0, 持平: 1, 回暖: 2, 上涨: 3, 大涨: 4 }
  const dims = new Map(rm.subs.map((c) => {
    const own = tree.closures.get(c.id)!
    const memo = new Map<string, number>()
    const depth = (id: string): number => memo.get(id) ?? (memo.set(id, 1 + Math.max(0, ...sk(id).prerequisites.filter((x) => own.has(x)).map(depth))), memo.get(id)!)
    const only = [...own].filter((id) => !rm.subs.some((o) => o.id !== c.id && tree.closures.get(o.id)!.has(id))).length
    return [c.id, { depth: Math.max(...[...own].map(depth)), only }]
  }))
  const MAXN = Math.max(...rm.subs.map((c) => c.plan.length))
  /** 首页：全部岗位按方向分组，一屏看全。三栏，每栏放一到三个方向；方向里按需求从高到低排。
   *  一行一个岗位：一个小球（越大要学的越多，颜色是方向的颜色）、名字、需求走向的箭头 */
  const COLS = [['ai'], ['dev', 'security'], ['data', 'systems', 'qa-ops']]
  const lost = rm.categories.filter((c) => !COLS.flat().includes(c.id)).map((c) => c.id)
  if (lost.length) throw new Error(`首页的 COLS 里还没放这些方向：${lost.join('、')}`)
  const rank = new Map(GROWTH.map(([id], k) => [id, k]))
  const trendOf = new Map(GROWTH)
  const row = (c: (typeof rm.subs)[number], cat: (typeof rm.categories)[number]) => {
    const trend = trendOf.get(c.id)!
    const d = dims.get(c.id)!
    return `<a class="job" href="career/${c.id}/" data-id="${c.id}" data-name="${esc(c.name)}" data-cat="${esc(cat.name)}" data-intro="${esc(c.intro)}" data-trend="${ARROW[trend]} ${trend}" data-level="${LEVEL[trend]}" data-n="${c.plan.length}" data-depth="${d.depth}" data-hours="${c.hours ?? ''}" style="--s:${(c.plan.length / MAXN).toFixed(2)}"><span class="ic" hidden>${icon(c.icon)}</span><span class="orb"></span><b>${esc(c.name)}</b><span class="tr t-${LEVEL[trend] >= 3 ? 'hot' : LEVEL[trend] === 0 ? 'down' : 'mid'}" title="近几年招聘需求：${trend}（估算）">${ARROW[trend]}</span><span class="tag">在学</span></a>`
  }
  const rows = () =>
    COLS.map((ids) => `<div class="col">${ids.map((id) => {
      const cat = rm.categories.find((x) => x.id === id)!
      const list = cat.subIds.map((x) => subs.get(x)!).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)
      return `<section class="grp" style="--c:var(--c-${cat.id})"><h2>${esc(cat.name)}<span>${list.length}</span></h2>${list.map((c) => row(c, cat)).join('')}</section>`
    }).join('')}</div>`).join('')

  // ── 首页：问题“你想成为什么”，左边全部岗位按方向分组，右边是指到的那个岗位。点一个，它从原地放大铺满屏幕：它是什么、它的技能树；点“就学这个”记下来，进这条路线 ──
  {
    // 首页的脚本要用的：每个岗位要学的技能，每个技能的全部前置（点亮它就连前置一起点亮，熄灭它就连依赖它的一起熄灭）
    const data = {
      careers: Object.fromEntries(rm.subs.map((c) => [c.id, c.plan.map((p) => p.skillId)])),
      up: Object.fromEntries(rm.skills.map((s) => [s.id, [...tree.ancestors(s.id)]])),
      // 写了小时数的技能各要几小时：岗位的技能都写了，就按小时说还差多少
      hours: Object.fromEntries(rm.skills.filter((s) => s.hours !== null).map((s) => [s.id, s.hours])),
    }
    // 技能树的脚本、样式和数据（从首页出发的路径）：打开一个岗位的详情时先下好，点“就学这个”就不用等
    const appFiles = [...[...app.matchAll(/(?:src|href)="\.\.\/\.\.\/([^"]+)"/g)].map((m) => m[1]), 'tree/data/roadmap.json']
    put({
      path: '',
      title: `你想成为什么？${rm.subs.length} 个计算机岗位，各要学哪些技能 | ${NAME}`,
      description: `${rm.subs.length} 个计算机岗位，各要学哪些技能、按什么顺序学、去哪免费学。点亮你会的，看离岗位还差几个。免费，不用注册。`,
      body: `
<script>
/* 技能树以前在首页：旧的分享链接和技能链接（#share=… / #/skill/…）转到 tree/ */
if (/^#(\\/|share=)/.test(location.hash)) location.replace('tree/' + location.hash)
/* 选定过路线：新打开首页直接进去；同一个标签页里再回首页、从站里点回来（想换方向）就不跳 */
try {
  const route = localStorage.getItem(${JSON.stringify(ROUTE_KEY)})
  if (${JSON.stringify(rm.subs.map((c) => c.id))}.includes(route) && !sessionStorage.getItem(${JSON.stringify(SEEN_KEY)}) && !document.referrer.startsWith(location.origin)) location.replace('career/' + route + '/index.html')
  sessionStorage.setItem(${JSON.stringify(SEEN_KEY)}, '1')
} catch {}
</script>
<svg width="0" height="0" class="defs" aria-hidden="true">${[...new Set(rm.subs.flatMap((c) => [...tree.closures.get(c.id)!]))].map((id) => `<symbol id="i-${id}" viewBox="0 0 24 24">${icon(sk(id).icon)}</symbol>`).join('')}</svg>
<canvas class="dust" aria-hidden="true"></canvas>
<div class="home">
  <div class="map">
    <div class="hello"><h1>你想成为什么？</h1><p>${rm.subs.length} 个岗位，${rm.categories.length} 个方向。点一个，看要学什么。</p></div>
    <div class="jobs">${rows()}</div>
    <p class="legend"><span class="orb" style="--s:.3"></span><span class="orb" style="--s:1"></span>球越大，要学的越多　<b>↑↑ ↑ → ↓</b> 近几年招聘需求的走向（估算）</p>
  </div>
  <div class="stage" aria-live="polite">
    <div class="sel">
      <p class="sel-cat"></p>
      <h2 class="sel-name"></h2>
      <p class="sel-br"></p>
      <p class="sel-meta"></p>
      <button type="button" class="sel-go">看要学什么</button>
    </div>
  </div>
</div>
<aside class="pick" aria-label="岗位详情" inert>
  <button type="button" class="x" aria-label="关闭"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button>
  <div class="pk-l">
    <h2 class="pk-name"></h2>
    <p class="pk-meta"></p>
    <p class="pk-intro"></p>
    ${rm.subs.map((c) => `<p class="dom" data-id="${c.id}"><b>技能在</b>${rm.areas.map((a) => [a, c.plan.filter((p) => sk(p.skillId).areaId === a.id).length] as const).filter(([, n]) => n).map(([a, n]) => `<a href="tree/#/area/${a.id}">${esc(a.name)} ${n}</a>`).join('')}</p>`).join('')}
    <a class="go" href="">就学这个</a>
  </div>
  <div class="pk-r">
    <div class="minis">${rm.subs.map((c) => `<div class="mini" data-id="${c.id}">${miniTree(c, false)}${miniTree(c, true)}</div>`).join('')}</div>
    ${rm.subs.map((c) => `<div class="has" data-id="${c.id}"><p class="pk-ask">要学这 ${c.plan.length} 个，会的点一下</p><div class="quick">${c.plan.map(({ skillId: id }) => `<button type="button" class="chip" data-s="${id}" aria-pressed="false"><svg width="14" height="14" aria-hidden="true"><use href="#i-${id}"/></svg>${esc(sk(id).name)}</button>`).join('')}</div></div>`).join('')}
  </div>
</aside>

<script>
const KEY = ${JSON.stringify(PROGRESS_KEY)}, D = ${JSON.stringify(data)}
let store = null
try { store = JSON.parse(localStorage.getItem(KEY)) } catch {}
if (store?.format !== 'cs-skill-tree-progress') store = { format: 'cs-skill-tree-progress', version: 1, skills: {} }
const lit = () => new Set(Object.keys(store.skills).filter((k) => store.skills[k].status === 'done'))
const pick = document.querySelector('.pick')
const minis = pick.querySelector('.minis')
const jobs = [...document.querySelectorAll('.job')]
const job = (id) => jobs.find((j) => j.dataset.id === id)
let current = null
let saved = null
try { saved = localStorage.getItem(${JSON.stringify(ROUTE_KEY)}) } catch {}
/** 正在学的那个：名字后面写“在学” */
job(saved)?.classList.add('mine')
/** 一个岗位还差几个、一共几个 */
const count = (id) => {
  const l = lit()
  const need = D.careers[id]
  return { total: need.length, left: need.filter((s) => !l.has(s)).length }
}
/**
 * 打开一个岗位：详情的四条边从这一格的四条边出发，放大铺满屏幕，里面换成它：名字、介绍、小树（重新长一遍）、要学的技能。
 * id 为空就关上：缩回打开它的那一格
 */
function choose(id) {
  const j = job(id) || job(current)
  if (j) {
    const r = j.getBoundingClientRect()
    pick.style.setProperty('--t', r.top + 'px')
    pick.style.setProperty('--l', r.left + 'px')
    pick.style.setProperty('--r', innerWidth - r.right + 'px')
    pick.style.setProperty('--b', innerHeight - r.bottom + 'px')
  }
  if (id) {
    for (const m of pick.querySelectorAll('.on')) m.classList.remove('on')
    // 先在格子的位置站好（顺便让小树的动画从头来），再放大
    void pick.offsetWidth
    for (const m of pick.querySelectorAll('.mini, .has, .dom')) m.classList.toggle('on', m.dataset.id === id)
    pick.querySelector('.pk-name').textContent = j.dataset.name
    pick.querySelector('.pk-intro').textContent = j.dataset.intro
    const go = pick.querySelector('.go')
    go.setAttribute('href', 'career/' + id + '/index.html')
    go.textContent = id === saved ? '继续学这个' : '就学这个'
    pick.scrollTop = 0
  }
  current = id
  if (id) prefetch(['career/' + id + '/index.html', ...${JSON.stringify(appFiles)}])
  pick.classList.toggle('open', !!id)
  pick.inert = !id
  document.documentElement.classList.toggle('lock', !!id)
  if (id) {
    render()
    layout()
  } else j?.focus({ preventScroll: true })
}
/** 让浏览器空闲时先把这些文件下好（下过的不再下） */
const fetched = new Set()
function prefetch(urls) {
  for (const href of urls) {
    if (fetched.has(href)) continue
    fetched.add(href)
    const l = document.createElement('link')
    l.rel = 'prefetch'
    l.href = href
    document.head.append(l)
  }
}
/** 小树竖着还是横着：在 w × h 的框里哪个画得大用哪个；返回画出来多高 */
function orient(m, w, h) {
  const box = (svg) => svg.getAttribute('viewBox').split(' ').map(Number).slice(2)
  const fit = ([vw, vh]) => Math.min(w / vw, h / vh)
  const side = fit(box(m.querySelector('.side'))) > fit(box(m.querySelector('.up')))
  m.classList.toggle('is-side', side)
  const [vw, vh] = box(m.querySelector(side ? '.side' : '.up'))
  return Math.min(h, (w * vh) / vw)
}
/** 详情里的小树：一栏宽、最高半屏，框按树的形状收紧 */
function layout() {
  const m = pick.querySelector('.mini.on')
  if (m) minis.style.height = Math.round(orient(m, minis.clientWidth, Math.min(innerHeight * 0.5, 420))) + 'px'
}
addEventListener('resize', layout)
function render() {
  const l = lit()
  for (const b of pick.querySelectorAll('.quick .chip')) b.setAttribute('aria-pressed', l.has(b.dataset.s))
  for (const n of document.querySelectorAll('.mini .n[data-s]')) n.classList.toggle('lit', l.has(n.dataset.s))
  for (const j of jobs) {
    const { total, left } = count(j.dataset.id)
    j.style.setProperty('--p', ((total - left) / total).toFixed(3))
  }
  if (current) {
    const { total, left } = count(current)
    // 这个岗位的技能都写了小时数：按小时说，比数个数实在
    const need = D.careers[current], l = lit()
    const known = need.every((s) => s in D.hours)
    const sum = (ids) => ids.reduce((a, s) => a + D.hours[s], 0).toLocaleString('en-US')
    pick.querySelector('.pk-meta').textContent = job(current).dataset.cat + ' · ' + total + ' 个技能' + (known ? ' · 约 ' + sum(need) + ' 小时' : '') +
      (left === 0 ? ' · 已达成' : left < total ? (known ? ' · 还差约 ' + sum(need.filter((s) => !l.has(s))) + ' 小时' : ' · 还差 ' + left + ' 个') : '')
  }
}
/** 会了：连前置一起点亮。点错了再点一下：连依赖它的一起熄灭（和技能树里的规则一样） */
function toggle(id) {
  if (store.skills[id]?.status === 'done') {
    for (const s of Object.keys(store.skills)) if (s === id || D.up[s]?.includes(id)) delete store.skills[s]
  } else for (const s of [...D.up[id], id]) store.skills[s] = { status: 'done' }
  try { localStorage.setItem(KEY, JSON.stringify(store)) } catch {}
  render()
}
for (const b of pick.querySelectorAll('.quick .chip')) b.addEventListener('click', () => toggle(b.dataset.s))
for (const j of jobs) {
  j.addEventListener('click', (e) => {
    e.preventDefault()
    choose(j.dataset.id)
  })
}
pick.querySelector('.x').addEventListener('click', () => choose(null))
addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) choose(null) })
pick.querySelector('.go').addEventListener('click', () => {
  try { localStorage.setItem(${JSON.stringify(ROUTE_KEY)}, current) } catch {}
})
render()
</script>
<script type="module">
/* 首页的粒子（粒子阵见 site/particles.js，和技能树共用）。页面本身不靠它：没有脚本时左边的分组目录照样能用。
   右边：几千个点聚成当前岗位的图标，颜色是它所在方向的颜色，需求越热越多的点像火星一样往上飘。
   鼠标指到（或键盘走到）左边哪个岗位，点就散开，聚成那个岗位的图标。
   左边每个岗位前面的小球也是点画的：越大要学的越多。
   点一个岗位，详情打开，粒子聚成另一个形状；关上变回图标。点“就学这个”，所有点朝镜头冲出去，再进岗位页。
   系统设置了减少动画时一样，只是点不飞、不转。 */
import { createField, SHAPES } from './particles.js?v=${V}'
const field = createField(document.querySelector('.dust'), { shape: 'sphere', arrive: true, strength: 1.35, control: true, web: true })
if (field.live) {
  document.documentElement.classList.add('fx')
  const pick = document.querySelector('.pick')
  const stage = document.querySelector('.stage')
  const jobs = [...document.querySelectorAll('.job')]
  const TAU = Math.PI * 2
  const open = () => pick.classList.contains('open')

  // 把岗位的图标画到一张小画布上，从有墨的像素里取点：九成聚成图标（前后两面加中间一层，有厚度），一成散在周围
  const S = 200, M = 7000
  const cloud = (svg) => new Promise((done) => {
    const g = svg.cloneNode(true)
    g.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    g.setAttribute('width', S)
    g.setAttribute('height', S)
    const img = new Image()
    img.onerror = () => done(null)
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = c.height = S
      const x = c.getContext('2d', { willReadFrequently: true })
      x.drawImage(img, 0, 0, S, S)
      const px = x.getImageData(0, 0, S, S).data
      const ink = []
      for (let i = 3; i < px.length; i += 4) if (px[i] > 110) ink.push((i - 3) / 4)
      if (!ink.length) return done(null)
      const out = new Float32Array(M * 3)
      for (let k = 0; k < M; k++) {
        let p
        if (k % 10) {
          const q = ink[Math.floor(Math.random() * ink.length)]
          const z = k % 3 ? (k % 2 ? 0.13 : -0.13) : (Math.random() * 2 - 1) * 0.13
          p = [(((q % S) + Math.random()) / S * 2 - 1) * 0.92, ((Math.floor(q / S) + Math.random()) / S * 2 - 1) * 0.92, z]
        } else {
          const a = Math.random() * TAU, y = Math.random() * 2 - 1, rr = (1.15 + Math.random() * 0.45) * Math.sqrt(1 - y * y)
          p = [Math.cos(a) * rr, y * 1.3, Math.sin(a) * rr * 0.6]
        }
        out.set(p, k * 3)
      }
      done(out)
    }
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(g))
  })
  const clouds = []
  const el = (c) => document.querySelector('.sel-' + c)
  let sel = Math.max(0, jobs.findIndex((j) => j.classList.contains('mine')))
  /** 每个岗位：小球在屏幕上哪、多大、什么颜色。隔一会儿量一次（滚动、改窗口大小、换深浅色都跟得上） */
  let spots = []
  let measured = 0
  const measure = () => {
    spots = jobs.map((j) => {
      const o = j.querySelector('.orb')
      const r = o.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2, color: getComputedStyle(o).color, level: Number(j.dataset.level) }
    })
    const s = stage.getBoundingClientRect()
    if (s.width > 40) {
      const t = el('cat').getBoundingClientRect().top
      const h = t ? Math.max(100, t - s.top - 24) : s.height
      field.place(s.left + s.width / 2, s.top + h / 2 + 8, Math.min(s.width * 0.36, h * 0.42))
    } else field.place(innerWidth / 2, innerHeight * 0.5, Math.min(innerWidth, innerHeight) * 0.3)
    if (!open()) field.tint(spots[sel].color)
  }
  const show = () => {
    const j = jobs[sel], d = j.dataset
    jobs.forEach((x, i) => x.classList.toggle('on', i === sel))
    stage.style.setProperty('--c', getComputedStyle(j.querySelector('.orb')).color)
    el('cat').textContent = d.cat
    el('name').textContent = d.name
    el('br').textContent = d.intro
    const { total, left } = count(d.id)
    el('meta').textContent = ['需求 ' + d.trend, d.n + ' 个技能' + (d.hours ? '，约 ' + Number(d.hours).toLocaleString('en-US') + ' 小时' : ''), '最长要连着学 ' + d.depth + ' 层', left < total ? '你已会 ' + (total - left) + ' 个' : ''].filter(Boolean).join('　·　')
    el('go').textContent = j.classList.contains('mine') ? '继续学这个' : '看要学什么'
    field.heat(d.level / 4)
    if (spots[sel]) field.tint(spots[sel].color)
    if (!open() && clouds[sel]) field.shape(clouds[sel], sel)
  }
  const select = (i) => {
    if (i === sel || i < 0 || i >= jobs.length) return
    sel = i
    field.pulse(0.12)
    show()
  }
  measure()
  show()
  // 先做选中的那个，其余的一个个补上
  ;(async () => {
    for (const i of [sel, ...jobs.keys()]) {
      if (clouds[i]) continue
      clouds[i] = await cloud(jobs[i].querySelector('.ic svg'))
      if (i === sel) show()
    }
  })()
  jobs.forEach((j, i) => {
    j.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') select(i) })
    j.addEventListener('focus', () => select(i))
  })
  el('go').addEventListener('click', () => choose(jobs[sel].dataset.id))
  addEventListener('keydown', (e) => {
    if (open() || e.metaKey || e.ctrlKey || e.altKey || !/^Arrow(Up|Down)$/.test(e.key)) return
    e.preventDefault()
    const next = (sel + (e.key === 'ArrowDown' ? 1 : jobs.length - 1)) % jobs.length
    jobs[next].focus()
  })
  addEventListener('scroll', () => { measured = 0 }, { passive: true })
  addEventListener('resize', () => { measured = 0 })

  // 小球：单位球面上匀匀地撒 90 个点，每个岗位取前面若干个，各转各的
  const BALL = Array.from({ length: 90 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 90, r = Math.sqrt(1 - y * y), a = i * 2.39996323
    return [Math.cos(a) * r, y, Math.sin(a) * r]
  })
  field.onFrame((ctx) => {
    const now = performance.now()
    if (now - measured > 500 && !open()) { measured = now; measure() }
    if (!field.calm) field.aim(Math.sin(now / 2300) * 0.32, Math.sin(now / 3700) * 0.06)
    if (open()) return
    const t = field.calm ? 0 : now / 1000
    spots.forEach((s, i) => {
      if (s.y < -30 || s.y > innerHeight + 30) return
      const on = i === sel
      ctx.fillStyle = s.color
      const a = t * (0.5 + s.level * 0.12) + i
      const ca = Math.cos(a), sa = Math.sin(a)
      const n = Math.round(26 + 64 * Math.min(1, s.r / 13))
      for (let k = 0; k < n; k++) {
        const [x, y, z] = BALL[Math.floor((k * 90) / n)]
        const x1 = x * ca - z * sa, z1 = x * sa + z * ca
        ctx.globalAlpha = (on ? 0.95 : 0.7) * (0.35 + 0.65 * (1 - (z1 + 1) / 2))
        const sz = on ? 1.7 : 1.3
        ctx.fillRect(s.x + x1 * s.r - sz / 2, s.y + y * s.r - sz / 2, sz, sz)
      }
      // 需求热的：小球上面飘几粒火星
      if (!field.calm) for (let k = 0; k < s.level - 1; k++) {
        const u = (t * 0.5 + k * 0.37 + i * 0.13) % 1
        ctx.globalAlpha = 0.8 * (1 - u)
        ctx.fillRect(s.x + Math.sin(u * 5 + k * 2 + i) * 3.5, s.y - s.r - u * 12, 1.4, 1.4)
      }
    })
  })

  // 打开详情：聚成另一个形状，从名字那里炸一圈；关上变回图标
  const boom = (node, n, power) => { const r = node.getBoundingClientRect(); field.burst(r.left + r.width / 2, r.top + r.height / 2, n, power); field.pulse(0.3 * power) }
  let was = false
  new MutationObserver(() => {
    if (open() === was) return
    was = open()
    if (was) {
      const i = jobs.findIndex((j) => j.dataset.id === current)
      if (i >= 0 && i !== sel) { sel = i; show() }
      field.place(innerWidth / 2, innerHeight * 0.8, Math.min(innerWidth, innerHeight) * 0.34)
      field.morph(SHAPES[[0, 2, 3, 4, 5, 6][sel % 6]])
      boom(jobs[sel], 70, 1.1)
    } else { measure(); show() }
  }).observe(pick, { attributes: true, attributeFilter: ['class'] })
  for (const b of pick.querySelectorAll('.quick .chip')) b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') === 'true') boom(b, 30, 0.7) })
  pick.querySelector('.go').addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    const href = e.currentTarget.href
    boom(e.currentTarget, 140, 1.6)
    field.warp().then(() => { location.href = href })
  })
}
</script>
`,
    })
  }

  /** 做法里的 [标题](https://…) 写成链接 */
  const md = (t: string) => esc(t).replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener">$1</a>')
  /** 职业页、技能页 HTML 里的一个小节 */
  const list = (title: string, items: string[]) => (items.length ? `<h2>${title}</h2><ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>` : '')

  // ── 职业页：这个职业的天赋树。HTML 里是同样的内容，给搜索引擎和还没加载完的时候看 ──
  for (const c of rm.subs) {
    const root = '../../'
    const nSteps = Math.max(...c.plan.map((p) => p.step))
    const skillLink = (id: string) => `<a href="${root}skill/${id}/">${esc(sk(id).name)}</a>`
    put({
      path: `career/${c.id}/`,
      title: `${c.name}要学什么？${c.plan.length} 个技能的学习路线 | ${NAME}`,
      description: `${c.intro}从${sk(c.plan[0].skillId).name}开始，按顺序分 ${nSteps} 步列出要学的 ${c.plan.length} 个技能，每个技能附公开课。`,
      crumbs: [[NAME, ''], ['职业路线', '#careers'], [c.name, `career/${c.id}/`]],
      app,
      body: `<h1>${esc(c.name)}</h1>
<p>${esc(c.intro)}</p>
${list('平时做什么', c.topics.map(esc))}
${list(`学习路线：${c.plan.length} 个技能`, c.plan.map((p) => skillLink(p.skillId)))}
${list('加分项', c.bonus.map(skillLink))}
${list('可以参考的开源项目', c.projects.map((l) => `<a href="${esc(l.url)}" rel="noopener">${esc(l.label)}</a>`))}`,
    })
  }

  // ── 技能页：它所在领域的树，这个技能的卡片已经打开。HTML 里是同样的内容 ──
  for (const s of rm.skills) {
    const pre = s.prerequisites.map(sk)
    const desc =
      `${s.intro}` +
      (s.steps.length ? `分 ${s.steps.length} 步学：${s.steps.map((x) => x.text).join('、')}。` : '') +
      (s.hours ? `全部学完大约 ${s.hours} 小时。` : '') +
      (pre.length ? `前置：${pre.map((x) => x.name).join('、')}。` : '不需要前置，可以直接开始。')
    put({
      path: `skill/${s.id}/`,
      title: `${s.name}怎么学：学习流程和公开课 | ${NAME}`,
      description: desc,
      crumbs: [[NAME, ''], [areas.get(s.areaId)!.name, '#skills'], [s.name, `skill/${s.id}/`]],
      app,
      body: `<h1>${esc(s.name)}</h1>
<p>${esc(s.intro)}</p>
${list('学习流程', s.steps.map((x) => `<b>${esc(x.text)}</b>${x.hours ? `（约 ${x.hours} 小时）` : ''}${x.detail ? `：${md(x.detail)}` : ''}`))}
${list('去哪学', s.resources.map((l) => `<a href="${esc(l.url)}" rel="noopener">${esc(l.label)}</a> ${esc(l.kind)} · ${l.free ? '免费' : '付费'}`))}`,
    })
  }

  // ── sitemap ──
  const urls = [...out.keys()].map((k) => SITE + k.replace(/index\.html$/, ''))
  urls.splice(1, 0, SITE + 'tree/')
  out.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`)
  return out
}

// ── 命令行：写进 dist/ ──
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
  const DIST = join(ROOT, 'dist')
  const rm = JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'roadmap.json'), 'utf8')) as Roadmap
  // 除了技能树（dist/tree，vite 刚打包好的），其余全部重写
  for (const f of readdirSync(DIST)) if (f !== 'tree') rmSync(join(DIST, f), { recursive: true, force: true })
  // 职业页和技能页要加载技能树：从 vite 打包好的 tree/index.html 里拿脚本和样式
  const treeHtml = readFileSync(join(DIST, 'tree', 'index.html'), 'utf8')
  // 相对路径（./assets/…）换成从职业页、技能页出发的 ../../tree/assets/…
  const app = (treeHtml.match(/<script type="module"[^>]*><\/script>|<link rel="(?:stylesheet|modulepreload)"[^>]*>/g) ?? []).join('\n').replaceAll('"./assets/', '"../../tree/assets/')
  const site = renderSite(rm, app)
  for (const [path, html] of site) {
    mkdirSync(dirname(join(DIST, path)), { recursive: true })
    writeFileSync(join(DIST, path), html)
  }
  // 样式里互相引用的也带上版本号（见 V）
  for (const f of readdirSync(join(ROOT, 'site'))) {
    if (f.endsWith('.css')) writeFileSync(join(DIST, f), readFileSync(join(ROOT, 'site', f), 'utf8').replace(/(@import\s+['"][^'"]+\.css)/g, `$1?v=${V}`))
    else copyFileSync(join(ROOT, 'site', f), join(DIST, f))
  }
  copyFileSync(join(ROOT, 'docs', 'og.jpg'), join(DIST, 'og.jpg'))
  console.log(`静态页面：${site.size} 个文件`)
}
