// 职业页左下角的“下一步”：这条路线上现在就能学的技能（前置都点亮了），最多三个，写着各要几小时。
// 点一个就打开它的卡片。回答“我现在该学哪个”，不用自己在树上找。
import type { CSSProperties } from 'react'
import { useApp } from '../state'
import { frontier, hoursLeft } from '../lib/tree'
import { SkillGlyph } from './glyphs'

export function NextUp() {
  const { tree, career, states, lit, steps, setFocus } = useApp()
  if (!career) return null
  const mine = tree.closures.get(career)!
  const next = frontier(tree, states).filter((id) => mine.has(id))
  // 做到一半的排最前，其余按被依赖得多少
  const started = (id: string) => (steps.get(id)?.length ? 0 : 1)
  const top = [...next].sort((a, b) => started(a) - started(b)).slice(0, 3)
  if (!top.length) return null
  return (
    <nav className="next-up" aria-label="下一步学什么">
      <h3>下一步{next.length > top.length && <small>能学的有 {next.length} 个</small>}</h3>
      {top.map((id) => {
        const s = tree.skill(id)
        const left = hoursLeft(tree, id, lit, steps)
        const part = (steps.get(id)?.length ?? 0) / (s.steps.length || 1)
        return (
          <button key={id} style={{ '--c': tree.areas.get(s.areaId)!.color } as CSSProperties} onClick={() => setFocus({ kind: 'skill', id }, { scroll: true })}>
            <span className="nu-icon"><SkillGlyph icon={s.icon} size={18} /></span>
            <span className="nu-name">{s.name}</span>
            <span className="nu-h">{part > 0 ? `做到 ${Math.round(part * 100)}%` : left !== null ? `约 ${left} 小时` : `${s.steps.length} 步`}</span>
          </button>
        )
      })}
    </nav>
  )
}
