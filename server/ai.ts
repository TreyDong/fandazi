import { all } from './db.ts'
import { loadPlaces, rank, REVIEW_SELECT, toReview, type RankInput } from './domain.ts'
import type { Place, User } from '../src/shared/types.ts'
import { KINDS, MOODS, VERDICTS } from '../src/shared/vocab.ts'

const cfg = {
  baseUrl: (process.env.AI_BASE_URL ?? '').replace(/\/+$/, ''),
  key: process.env.AI_API_KEY ?? '',
  model: process.env.AI_MODEL ?? '',
  headers: (() => {
    try { return JSON.parse(process.env.AI_EXTRA_HEADERS ?? '{}') as Record<string, string> } catch { return {} }
  })(),
  temperature: Number(process.env.AI_TEMPERATURE ?? '0.7'),
}

export const aiEnabled = () => Boolean(cfg.baseUrl && cfg.model)
export const aiModel = () => cfg.model || null

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string }

async function request(messages: ChatMessage[], stream: boolean, signal?: AbortSignal) {
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(cfg.key ? { authorization: `Bearer ${cfg.key}` } : {}), ...cfg.headers },
    body: JSON.stringify({ model: cfg.model, messages, stream, temperature: cfg.temperature }),
    signal: signal ?? AbortSignal.timeout(60_000),
  })
  if (!res.ok) throw new Error(`模型接口返回 ${res.status}：${(await res.text()).slice(0, 200)}`)
  return res
}

export async function complete(messages: ChatMessage[]) {
  const res = await request(messages, false)
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  return body.choices?.[0]?.message?.content ?? ''
}

export async function* stream(messages: ChatMessage[], signal?: AbortSignal) {
  const res = await request(messages, true, signal)
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += value
    const lines = buf.split('\n')
    buf = lines.pop() ?? ''
    for (const line of lines) {
      const data = line.trim().replace(/^data:\s*/, '')
      if (!data || data === '[DONE]' || !line.trim().startsWith('data:')) continue
      try {
        const delta = JSON.parse(data).choices?.[0]?.delta?.content
        if (delta) yield delta as string
      } catch { /* 跳过非 JSON 的心跳行 */ }
    }
  }
}

// 把一家店压成一行，给模型当事实依据
export function placeLine(p: Place) {
  const quotes = all<Parameters<typeof toReview>[0]>(`${REVIEW_SELECT} where r.place_id = ? and r.content is not null order by r.created_at desc limit 3`, p.id)
    .map(toReview)
    .map((r) => `「${r.content}」(${r.user.name}${r.user.dept ? '/' + r.user.dept : ''}，${VERDICTS[r.verdict]})`)
  return [
    `#${p.id} ${p.name}`,
    p.kinds.map((k) => KINDS[k]).join('/'),
    p.cuisine,
    p.price ? `人均¥${p.price}` : null,
    p.distance,
    p.area,
    p.groupMax ? `最多坐${p.groupMax}人` : null,
    p.tags.length ? `标签:${p.tags.join(',')}` : null,
    `闭眼冲${p.stats.must} 还行${p.stats.ok} 踩雷${p.stats.avoid}`,
    `累计${p.stats.visits}人次/本周${p.stats.week}`,
    p.topDishes.length ? `必点:${p.topDishes.map((d) => `${d.name}(${d.count})`).join(',')}` : null,
    p.mine.visits ? `当前用户吃过${p.mine.visits}次` : '当前用户没吃过',
    quotes.length ? `同事说:${quotes.join(' ')}` : null,
  ].filter(Boolean).join(' | ')
}

const PERSONA = `你是「饭搭子」，公司内部的吃饭参谋。说话像一个嘴很刁、但很靠谱的老同事：短句、具体、偶尔贫一句，不说空话。
铁律：
- 只推荐下面「平台数据」里出现的店，不编造店名、菜名、价格或评价。数据里没有就直说，并建议去「加一家店」。
- 提到店时用 [[店铺ID]] 标记，例如 [[12]]，前端会把它变成可点的卡片。
- 理由要引用同事的真实反馈（谁说了什么、几个人闭眼冲、有没有人踩雷），踩雷信息必须提醒。
- 一次推荐 1~3 家，先给结论再给理由。用简体中文。`

export function buildContext(user: User | null, input: RankInput, extra = '') {
  const ranked = rank(input, 14)
  const ids = new Set(ranked.map((r) => r.place.id))
  // 再补几家口碑最好的，避免关键词没命中时模型无米下锅
  const backup = loadPlaces(user?.id ?? null).filter((p) => !ids.has(p.id)).sort((a, b) => b.trust - a.trust).slice(0, 6)
  const moods = MOODS.filter((m) => input.moods?.includes(m.id)).map((m) => m.label)
  const mine = user
    ? all<{ name: string; verdict: string }>(`select p.name, r.verdict from reviews r join places p on p.id = r.place_id where r.user_id = ? order by r.created_at desc limit 8`, user.id)
    : []
  return [
    PERSONA,
    `当前用户：${user ? `${user.name}${user.dept ? `（${user.dept}）` : ''}` : '未登录'}`,
    mine.length ? `ta 最近的评价：${mine.map((m) => `${m.name}=${VERDICTS[m.verdict as keyof typeof VERDICTS]}`).join('，')}` : '',
    input.kind ? `场景：${KINDS[input.kind]}` : '',
    moods.length ? `状态：${moods.join('、')}` : '',
    input.budget ? `人均预算：¥${input.budget}` : '',
    input.headcount ? `人数：${input.headcount}` : '',
    extra,
    `今天是 ${new Date().toLocaleDateString('zh-CN', { weekday: 'long', month: 'long', day: 'numeric' })}。`,
    '平台数据（按匹配度排序）：',
    ...ranked.map((r) => placeLine(r.place)),
    ...(backup.length ? ['其他口碑店：', ...backup.map(placeLine)] : []),
  ].filter(Boolean).join('\n')
}

export function extractJson<T>(text: string): T | null {
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) return null
  try { return JSON.parse(m[0]) as T } catch { return null }
}
