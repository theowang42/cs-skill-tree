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
  const MAXD = Math.max(...[...dims.values()].map((d) => d.depth))
  /** 首页的目录：一行一个岗位，需求涨得越多越靠前：编号、名字和一句话、需求走向、大方向和要学几个；点亮了多少从行底铺开 */
  const rows = () =>
    GROWTH.map(([id, trend], k) => {
      const c = subs.get(id)!
      const cat = rm.categories.find((x) => x.subIds.includes(id))!
      return `<a class="job" href="career/${c.id}/" data-id="${c.id}" data-name="${esc(c.name)}" data-cat="${esc(cat.name)}" data-intro="${esc(c.intro)}" data-brief="${esc(c.brief)}" data-trend="${ARROW[trend]} ${trend}" data-no="${String(k + 1).padStart(2, '0')}" data-level="${LEVEL[trend]}" data-n="${c.plan.length}" data-depth="${dims.get(id)!.depth}" data-only="${dims.get(id)!.only}" data-hours="${c.hours ?? ''}" style="--i:${k + 1}"><span class="ic" hidden>${icon(c.icon)}</span><span class="no">${String(k + 1).padStart(2, '0')}</span><span class="nm"><b>${esc(c.name)}</b><span class="br">${esc(c.brief)}</span></span><span class="meta"><span class="tr t-${ARROW[trend].length > 1 ? 'hot' : trend === '下滑' ? 'down' : 'mid'}">${ARROW[trend]} ${trend}</span><span class="ct"><span class="tag">在学 · </span>${esc(cat.name)} · ${c.plan.length} 个技能${c.hours ? ` · 约 ${c.hours.toLocaleString('en-US')} 小时` : ''}</span></span></a>`
    }).join('')

  // ── 首页：问题“你想成为什么”，下面一张目录，一行一个岗位，一屏放下。点一行，它从原地放大铺满屏幕：它是什么、它的技能树；点“就学这个”记下来，进这条路线 ──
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
  <div class="hello"><h1>你想成为什么？</h1><span class="hello-hint">左右拖动或滚动换一个 · 点名字看要学什么<br>轨道上的竖线越高，近几年招聘需求涨得越多（估算）</span><p>${rm.subs.length} 个岗位，按近几年招聘需求涨得多少排（估算）</p></div>
  <div class="jobs" style="--n:${rm.subs.length};--half:${Math.ceil(rm.subs.length / 2)}">${rows()}</div>
  <div class="sel" aria-live="polite">
    <p class="sel-br"></p>
    <div class="sel-stats"></div>
    <button type="button" class="sel-go">看这个岗位</button>
  </div>
  <nav class="ticks" aria-hidden="true">${GROWTH.map(([id], k) => `<button type="button" tabindex="-1" data-id="${id}">${String(k + 1).padStart(2, '0')}</button>`).join('')}</nav>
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
/** 正在学的那行：黑底，后面写“在学” */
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
    // 轨道上：点没选中的先转过来，点选中的才打开
    if (!window.globePick || window.globePick(j.dataset.id)) choose(j.dataset.id)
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
/* 首页的选择界面（粒子阵见 site/particles.js，和技能树共用）：
   屏幕中间，几千个点聚成当前岗位的图标，有厚度，慢慢左右摆；20 个岗位按需求从高到低排在绕着它的一条轨道上，正前方那个就是选中的。
   拖动、滚轮、方向键、右边的编号都能换；每换一个，点全部散开，再聚成下一个岗位的图标。
   点选中的名字或按回车，粒子聚成另一个形状，详情打开；关上变回图标。点“就学这个”，所有点朝镜头冲出去，再进岗位页。
   系统设置了减少动画时界面一样，只是点不飞、不摆，换岗位时直接换。没有脚本时是那张一行一个岗位的目录 */
import { createField, SHAPES } from './particles.js?v=${V}'
const field = createField(document.querySelector('.dust'), { shape: 'sphere', arrive: true, strength: 1.3, control: true, center: 0.44, scale: 0.36, web: true })
  const MAXN = ${MAXN}, MAXD = ${MAXD}
if (field.live) {
  const root = document.documentElement
  root.classList.add('globe')
  const pick = document.querySelector('.pick')
  const jobs = [...document.querySelectorAll('.job')]
  const ticks = [...document.querySelectorAll('.ticks button')]
  const N = jobs.length
  const TAU = Math.PI * 2
  // 轨道：一个朝镜头倾过来的椭圆。A 左右多宽（窄屏收一点），B 上下多高，D 前后多深，C 整体往上提多少
  const B = 0.75, C = -0.2, D = 0.55
  const wide = () => Math.min(1.3, (innerWidth * 0.44) / (Math.min(innerWidth, innerHeight) * 0.4))
  const orbit = (a, A) => [Math.sin(a) * A, C + B * Math.cos(a), -Math.cos(a) * D]
  /** 第 i 个岗位离选中的差 d 个（可以是小数，带正负）时在轨道上的角度：正前方附近拉开，背面挤一点 */
  const angle = (d) => Math.sign(d) * Math.PI * Math.pow(Math.abs(d) / (N / 2), 0.74)
  const wrap = (d) => ((((d + N / 2) % N) + N) % N) - N / 2

  // 把每个岗位的图标画到一张小画布上，从有墨的像素里取点：七成聚成图标（前后两面加中间一层，有厚度），两成撒在轨道上，一成散在外圈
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
      const A = wide()
      const out = new Float32Array(M * 3)
      for (let k = 0; k < M; k++) {
        let p
        const kind = k % 10
        if (kind < 7) {
          const q = ink[Math.floor(Math.random() * ink.length)]
          const z = k % 3 ? (k % 2 ? 0.12 : -0.12) : (Math.random() * 2 - 1) * 0.12
          p = [(((q % S) + Math.random()) / S * 2 - 1) * 0.66, ((Math.floor(q / S) + Math.random()) / S * 2 - 1) * 0.66 - 0.04, z]
        } else if (kind < 9) {
          const a = Math.random() * TAU
          const j = 1 + (Math.random() - 0.5) * 0.09
          p = orbit(a, A * j)
          p[1] += (Math.random() - 0.5) * 0.04
        } else {
          const a = Math.random() * TAU
          const y = Math.random() * 2 - 1
          const rr = (1.5 + Math.random() * 0.7) * Math.sqrt(1 - y * y)
          p = [Math.cos(a) * rr * 1.4, y * 1.6, Math.sin(a) * rr * 0.45 + 0.5]
        }
        out.set(p, k * 3)
      }
      done(out)
    }
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(g))
  })
  const clouds = []
  const sculpt = () => { if (!open() && clouds[sel]) field.shape(clouds[sel], sel) }

  const el = (c) => document.querySelector('.sel-' + c)
  let sel = Math.max(0, jobs.findIndex((j) => j.classList.contains('mine')))
  /** 轨道现在转到哪（小数），慢慢追上 sel */
  let at = sel
  /** 图标外面三道弧：需求、要学多少、最深几层。want 是该到哪，arc 是现在画到哪 */
  let want = [0, 0, 0]
  const arc = [0, 0, 0]
  const levels = jobs.map((j) => Number(j.dataset.level))
  const open = () => pick.classList.contains('open')
  const show = () => {
    const j = jobs[sel]
    jobs.forEach((x, i) => x.classList.toggle('on', i === sel))
    ticks.forEach((x, i) => x.classList.toggle('on', i === sel))
    el('br').textContent = j.dataset.intro
    const { total, left } = count(j.dataset.id)
    const d = j.dataset
    const stat = (k, v, sub) => '<span><i>' + k + '</i><b>' + v + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</span>'
    el('stats').innerHTML = stat('需求', d.trend) + stat('要学', d.n + ' 个技能', d.hours ? '约 ' + Number(d.hours).toLocaleString('en-US') + ' 小时' : '') + stat('最深', d.depth + ' 层', '要连着学') + stat('专有', d.only + ' 个', '别的岗位不用') + (left < total ? stat('你已会', (total - left) + ' / ' + total) : '')
    want = [0.1 + 0.9 * (d.level / 4), d.n / MAXN, d.depth / MAXD]
    field.heat(d.level / 4)
    el('go').textContent = j.classList.contains('mine') ? '继续学这个' : '看这个岗位'
    sculpt()
  }
  const select = (i) => {
    const next = ((i % N) + N) % N
    if (next === sel) return
    sel = next
    field.pulse(0.1)
    field.burst(innerWidth / 2, innerHeight * 0.44, 0, 1.3)
    show()
  }
  show()
  // 先做选中的那个，其余的一个个补上
  ;(async () => {
    for (const i of [sel, ...jobs.keys()]) {
      if (clouds[i]) continue
      clouds[i] = await cloud(jobs[i].querySelector('.ic svg'))
      if (i === sel) sculpt()
    }
  })()

  /** 点轨道上的一个岗位：已经选中的就打开（返回 true），没选中的先转过来 */
  let moved = false
  window.globePick = (id) => {
    if (moved) return false
    const i = jobs.findIndex((j) => j.dataset.id === id)
    if (i === sel) return true
    select(i)
    return false
  }
  el('go').addEventListener('click', () => choose(jobs[sel].dataset.id))
  for (const t of ticks) t.addEventListener('click', () => select(jobs.findIndex((j) => j.dataset.id === t.dataset.id)))

  // 每一帧：轨道追上选中的岗位，把名字摆到轨道上各自的位置。前面的大而黑，转到后面的小而淡、点不到；再把轨道画成一圈细线，每个岗位一个小点
  let down = null
  let then = performance.now()
  field.onFrame((ctx, project) => {
    const now = performance.now()
    const dt = Math.min(0.05, (now - then) / 1000)
    then = now
    if (!down) at += wrap(sel - at) * (field.calm ? 1 : Math.min(1, dt * 7))
    if (!field.calm) field.aim(Math.sin(now / 2300) * 0.2, Math.sin(now / 3700) * 0.05)
    const A = wide()
    const pts = jobs.map((j, i) => {
      const d = wrap(i - at)
      const a = angle(d)
      const p = project(...orbit(a, A))
      const f = Math.max(0, 1 - Math.abs(d))
      const fit = Math.max(0.55, Math.min(1, Math.min(innerWidth, innerHeight) / 820))
      const k = Math.max(0.34, Math.min(0.66, 0.34 + (p.s - 0.82) * 0.72)) * (innerWidth < 700 ? 0.72 : fit)
      j.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + (k + (Math.max(0.7, fit) - k) * f).toFixed(3) + ')'
      j.style.opacity = Math.max(f, Math.max(0.07, Math.min(0.8, 0.42 - p.z * 0.9))).toFixed(2)
      j.style.zIndex = Math.round(100 - p.z * 50)
      j.classList.toggle('back', p.z > 0.2 && f === 0)
      return p
    })
    if (open()) return
    ctx.lineWidth = 1
    ctx.strokeStyle = ctx.fillStyle = field.ink
    let a0 = project(...orbit(0, A))
    for (let i = 1; i <= 120; i++) {
      const a = (i / 120) * TAU
      const b = project(...orbit(a, A))
      // 正前方那一小段不画，让给名字
      const near = Math.min(a, TAU - a)
      ctx.globalAlpha = near < 0.42 ? 0 : Math.max(0.05, 0.3 - b.z * 0.4)
      ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(b.x, b.y); ctx.stroke()
      a0 = b
    }
    // 每个岗位在轨道上立一根竖线：需求涨得越多越高
    pts.forEach((p, i) => {
      if (i === sel) return
      ctx.globalAlpha = Math.max(0.15, 0.7 - p.z * 0.9)
      const y = p.y - 20 * p.s
      ctx.beginPath(); ctx.arc(p.x, y, 2.2 * p.s, 0, TAU); ctx.fill()
      ctx.lineWidth = 1.6 * p.s
      ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x, y - (4 + levels[i] * 8) * p.s); ctx.stroke()
    })
    // 图标外面三道弧，缺口朝下让给名字：从左下顺时针画到右下。底下一圈淡的是满格，实的是这个岗位的值
    const A0 = 2.5, A1 = 6.92
    // 三道弧的线型和下面三格数据上方的小线段一一对应：实线是需求，虚线是要学多少，点线是最深几层
    const DASH = [[], [7, 5], [1.5, 5]]
    for (let k = 0; k < 3; k++) {
      arc[k] += (want[k] - arc[k]) * (field.calm ? 1 : Math.min(1, dt * 3.5))
      const r = 0.94 - k * 0.055
      const path = (to) => {
        ctx.beginPath()
        for (let i = 0; i <= 72; i++) {
          const a = A0 + (to - A0) * (i / 72)
          const q = project(Math.cos(a) * r, Math.sin(a) * r, 0)
          if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y)
        }
        ctx.stroke()
      }
      ctx.setLineDash([])
      ctx.lineWidth = 1
      ctx.globalAlpha = 0.1
      path(A1)
      ctx.setLineDash(DASH[k])
      ctx.lineWidth = 1.5
      ctx.globalAlpha = 0.7
      const tip = A0 + (A1 - A0) * arc[k]
      path(tip)
      ctx.setLineDash([])
      const q = project(Math.cos(tip) * r, Math.sin(tip) * r, 0)
      ctx.beginPath(); ctx.arc(q.x, q.y, 2.6, 0, TAU); ctx.fill()
    }
  })

  // 横着拖：轨道跟着手转，松手停在最近的那个岗位上；滚轮、方向键一个一个换
  addEventListener('pointerdown', (e) => { if (!open() && !e.target.closest('.sel, .ticks, .top')) { down = { x: e.clientX }; moved = false } })
  addEventListener('pointermove', (e) => {
    if (!down) return
    const dx = e.clientX - down.x
    if (!moved && Math.abs(dx) < 6) return
    moved = true
    root.classList.add('dragging')
    at -= dx / Math.max(220, innerWidth * 0.28)
    down.x = e.clientX
    const near = ((Math.round(at) % N) + N) % N
    if (near !== sel) { sel = near; show() }
  })
  const up = () => {
    if (down && moved) setTimeout(() => { moved = false }, 0)
    down = null
    root.classList.remove('dragging')
  }
  addEventListener('pointerup', up)
  addEventListener('pointercancel', up)
  let wheelAt = 0
  addEventListener('wheel', (e) => {
    if (open()) return
    e.preventDefault()
    const now = performance.now()
    if (now - wheelAt < 170 || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 8) return
    wheelAt = now
    select(sel + (e.deltaY + e.deltaX > 0 ? 1 : -1))
  }, { passive: false })
  addEventListener('keydown', (e) => {
    if (open() || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); select(sel + 1) }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); select(sel - 1) }
    else if (e.key === 'Enter' && !e.target.closest('button, a')) choose(jobs[sel].dataset.id)
  })

  // 打开详情：聚成另一个形状，从名字那里炸一圈；关上变回图标
  const boom = (node, n, power) => { const r = node.getBoundingClientRect(); field.burst(r.left + r.width / 2, r.top + r.height / 2, n, power); field.pulse(0.3 * power) }
  let was = false
  new MutationObserver(() => {
    if (open() === was) return
    was = open()
    if (was) { field.morph(SHAPES[[0, 2, 3, 4, 5, 6][sel % 6]]); boom(jobs[sel], 70, 1.1) }
    else show()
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
