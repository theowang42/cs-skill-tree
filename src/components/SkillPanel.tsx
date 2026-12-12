// 一个技能：像游戏里的技能卡。技能槽、名字、状态和大约几小时、一句话、点亮按钮、学习流程（每步具体做什么）、去哪学、要先点亮的、哪些岗位要它。
// 最有用的放前面：怎么学、去哪学；锁着的技能也能把做法读完，只是不能打勾。
import type { ReactNode } from 'react'
import type { SkillState } from '../types'
import { TREE_URL, useApp } from '../state'
import { fmtHours, hoursLeft } from '../lib/tree'
import { fx } from './Sparks'
import { SkillSlot } from './glyphs'
import { CardName, MiniSkill, StatusControl } from './common'

const BADGE: Record<SkillState, string> = { locked: '未解锁', available: '可点亮', done: '已点亮' }

/** 做法里的 [标题](https://…) 变成链接，其余照写 */
function rich(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let at = 0
  for (const m of text.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g)) {
    if (m.index > at) out.push(text.slice(at, m.index))
    out.push(<a key={m.index} href={m[2]} target="_blank" rel="noreferrer">{m[1]}<span aria-hidden> ↗</span></a>)
    at = m.index + m[0].length
  }
  if (at < text.length) out.push(text.slice(at))
  return out
}

export function SkillPanel({ id }: { id: string }) {
  const { tree, career, states, lit, steps } = useApp()
  const s = tree.skill(id)
  const jobs = tree.roadmap.subs.filter((c) => tree.closures.get(c.id)!.has(id))
  const state = states.get(id)!
  const left = hoursLeft(tree, id, lit, steps)
  let row = 1
  for (let p = s.parent; p; p = tree.skill(p).parent) row++

  return (
    <div className="detail" key={id}>
      <div className="card-head">
        <SkillSlot icon={s.icon} language={s.language} state={state} />
        <div className="card-title">
          <p className="card-kind">
            {s.language ? '语言天赋' : '技能'} · {tree.areas.get(s.areaId)!.name} · 第 {row} 层
          </p>
          <CardName name={s.name} />
          <span className={`badge b-${state}`}>{BADGE[state]}</span>
          {s.hours !== null && (
            <span className="badge b-hours">
              约 {fmtHours(s.hours)}
              {left !== null && left > 0 && left < s.hours && `，还差 ${left}`}
            </span>
          )}
        </div>
      </div>

      <p className="summary">{s.intro}</p>
      <StatusControl id={id} />
      {s.steps.length > 0 && <Flow id={id} />}

      <section className="card-sec">
        <h4>去哪学</h4>
        <ul className="links res">
          {s.resources.map((l) => (
            <li key={l.url}>
              <a href={l.url} target="_blank" rel="noreferrer">
                <span>{l.label} <span aria-hidden>↗</span></span>
                <small>{l.kind} · {l.free ? '免费' : '付费'}</small>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {s.prerequisites.length > 0 && (
        <section className="card-sec">
          <h4>先点亮上一级</h4>
          <div className="mini-row">{s.prerequisites.map((p) => <MiniSkill key={p} id={p} />)}</div>
        </section>
      )}

      {jobs.length > 0 && (
        <section className="card-sec">
          <h4>
            哪些岗位要它 <span className="count">{jobs.length} / {tree.roadmap.subs.length}</span>
          </h4>
          {/* 点一个就去那条路线，停在这个技能上 */}
          <div className="jobs-row">
            {jobs.map((c) => (
              <a key={c.id} className={c.id === career ? 'on' : ''} href={`${TREE_URL}../career/${c.id}/index.html#/skill/${id}`}>
                {c.name.replace(/工程师$/, '')}
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/** 学习流程：几步连成一条竖线，每步写着具体做什么、大约几小时，做完点一下；最后一步是实战，做出来就算会，全亮了技能就亮 */
function Flow({ id }: { id: string }) {
  const { tree, states, steps, setStep, readOnly } = useApp()
  const all = tree.skill(id).steps
  const lit = states.get(id) === 'done'
  const locked = states.get(id) === 'locked'
  const done = new Set(lit ? all.map((_, i) => i + 1) : steps.get(id) ?? [])
  return (
    <section className="card-sec">
      <h4>
        学习流程 <span className="count">{done.size} / {all.length}</span>
      </h4>
      <ol className={`flow${locked ? ' locked' : ''}`}>
        {all.map((st, i) => {
          const n = i + 1
          const on = done.has(n)
          return (
            <li key={n} className={`${on ? 'done' : ''}${n === all.length ? ' last' : ''}`}>
              <button
                disabled={locked || readOnly}
                aria-pressed={on}
                title={locked ? '先点亮上一级，才能打勾' : on ? '再点一下取消' : '做完了就点亮这一步'}
                onClick={(e) => {
                  // 做完一步：从序号那里炸一小圈
                  if (!on) fx.burstAt(e.currentTarget.querySelector('.dot'), 22, 0.6)
                  setStep(id, n, !on)
                }}
              >
                <span className="dot">{on ? '✓' : n}</span>
                <span className="step-name">{st.text}{n === all.length && <span className="boss"> ★</span>}</span>
                {st.hours !== null && <span className="step-h">{st.hours}h</span>}
              </button>
              {st.detail && <p className="step-detail">{rich(st.detail)}</p>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
