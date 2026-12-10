export type Kind = 'delivery' | 'dine' | 'group'
export type Verdict = 'must' | 'ok' | 'avoid'

export const KINDS: Record<Kind, string> = { delivery: '外卖', dine: '到店吃', group: '聚餐' }
export const VERDICTS: Record<Verdict, string> = { must: '闭眼冲', ok: '还行', avoid: '踩雷' }
export const SCENES = ['工作午餐', '加班夜宵', '一个人', '聚餐', '请客', '下午茶']
export const TAGS = ['辣', '清淡', '减脂', '量大', '快', '夜宵', '汤', '热乎', '有包间', '适合聊天', '甜品', '咖啡', '便宜']

export type Mood = {
  id: string
  label: string
  tags?: string[]
  rich?: boolean
  cheap?: boolean
  novelty?: boolean
  trending?: boolean
}

export const MOODS: Mood[] = [
  { id: 'spicy', label: '想吃辣', tags: ['辣'] },
  { id: 'light', label: '清淡养胃', tags: ['清淡', '汤'] },
  { id: 'fit', label: '减脂中', tags: ['减脂'] },
  { id: 'overtime', label: '加班续命', tags: ['量大', '夜宵'] },
  { id: 'fast', label: '赶时间', tags: ['快'] },
  { id: 'rain', label: '下雨天', tags: ['汤', '热乎'] },
  { id: 'payday', label: '发工资了', rich: true },
  { id: 'broke', label: '月底了', cheap: true },
  { id: 'new', label: '想试新的', novelty: true },
  { id: 'hot', label: '跟着大家吃', trending: true },
]
