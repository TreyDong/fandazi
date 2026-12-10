import { all, get, parseList } from './db.ts'
import type { Place, PlaceStats, Quote, Review, Twin, User } from '../src/shared/types.ts'
import { MOODS, type Kind, type Verdict } from '../src/shared/vocab.ts'

const DAY = 86_400_000

type PlaceRow = {
  id: number; name: string; kinds: string; cuisine: string | null; area: string | null
  distance: string | null; price: number | null; platform: string | null; tags: string
  group_max: number | null; note: string | null; cover: string | null; created_at: number
}
type ReviewRow = {
  id: number; place_id: number; user_id: string; verdict: Verdict; dishes: string
  price: number | null; scene: string | null; content: string | null; created_at: number
  name: string; dept: string | null
}

export const toUser = (r: { user_id: string; name: string; dept: string | null }): User => ({
  id: r.user_id, name: r.name, dept: r.dept,
})

export const toReview = (r: ReviewRow): Review => ({
  id: r.id, placeId: r.place_id, verdict: r.verdict, dishes: parseList(r.dishes), price: r.price,
  scene: r.scene, content: r.content, createdAt: r.created_at, user: toUser(r),
})

export const REVIEW_SELECT = `select r.*, u.name, u.dept from reviews r join users u on u.id = r.user_id`

// 数据量是公司内部规模（几百家店），全量载入内存聚合最简单
export function loadPlaces(userId: string | null, ids?: number[]): Place[] {
  const where = ids?.length ? `where id in (${ids.map(() => '?').join(',')})` : ''
  const rows = all<PlaceRow>(`select * from places ${where}`, ...(ids ?? []))
  if (!rows.length) return []
  const reviews = all<ReviewRow>(`${REVIEW_SELECT} order by r.created_at desc`)
  const visits = all<{ place_id: number; user_id: string; created_at: number }>('select place_id, user_id, created_at from visits')
  const weekAgo = Date.now() - 7 * DAY

  const byPlace = new Map<number, { reviews: ReviewRow[]; visits: typeof visits }>()
  for (const r of rows) byPlace.set(r.id, { reviews: [], visits: [] })
  for (const r of reviews) byPlace.get(r.place_id)?.reviews.push(r)
  for (const v of visits) byPlace.get(v.place_id)?.visits.push(v)

  return rows.map((p) => {
    const b = byPlace.get(p.id)!
    const count = (v: Verdict) => b.reviews.filter((r) => r.verdict === v).length
    const touches = [...b.reviews.map((r) => ({ user_id: r.user_id, created_at: r.created_at })), ...b.visits]
    const stats: PlaceStats = {
      must: count('must'), ok: count('ok'), avoid: count('avoid'), reviews: b.reviews.length,
      visits: touches.length,
      visitors: new Set(touches.map((t) => t.user_id)).size,
      week: touches.filter((t) => t.created_at > weekAgo).length,
      lastAt: touches.length ? Math.max(...touches.map((t) => t.created_at)) : null,
    }
    const dishCount = new Map<string, number>()
    for (const r of b.reviews) if (r.verdict !== 'avoid') for (const d of parseList(r.dishes)) dishCount.set(d, (dishCount.get(d) ?? 0) + 1)
    const quoteRow = (['must', 'ok', 'avoid'] as const).map((v) => b.reviews.find((r) => r.content && r.verdict === v)).find(Boolean)
    const quote: Quote | null = quoteRow
      ? { content: quoteRow.content!, verdict: quoteRow.verdict, user: toUser(quoteRow), createdAt: quoteRow.created_at }
      : null
    const mineTouches = userId ? touches.filter((t) => t.user_id === userId) : []
    return {
      id: p.id, name: p.name, kinds: parseList(p.kinds) as Kind[], cuisine: p.cuisine, area: p.area,
      distance: p.distance, price: p.price, platform: p.platform, tags: parseList(p.tags),
      groupMax: p.group_max, note: p.note, cover: p.cover, createdAt: p.created_at, stats,
      // 贝叶斯平滑：评价少的店不会因为一条好评就冲到顶
      trust: (stats.must + stats.ok * 0.6 + 1.2) / (stats.reviews + 2),
      topDishes: [...dishCount].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, count]) => ({ name, count })),
      quote,
      mine: { visits: mineTouches.length, lastAt: mineTouches.length ? Math.max(...mineTouches.map((t) => t.created_at)) : null },
    }
  })
}

export type RankInput = {
  userId: string | null
  kind?: Kind
  moods?: string[]
  budget?: number
  headcount?: number
  q?: string
  excludeIds?: number[]
}

// 中文不分词：去掉口语虚字后取单字和相邻双字，足够匹配店名、菜名、标签
const STOP = new Set('我你他她们想要吃点个的了吧呢啊吗今天中午晚上明有没什么来一份去哪家店推荐好请帮给和或者还是不太很就都也最'.split(''))
function queryGrams(q: string) {
  const parts = q.toLowerCase().split(/[^\p{Script=Han}a-z0-9]+/u).filter(Boolean)
  const uni = new Set<string>(), bi = new Set<string>()
  for (const part of parts) {
    if (/^[a-z0-9]+$/.test(part)) { if (part.length > 1) bi.add(part); continue }
    const chars = [...part]
    chars.forEach((ch, i) => {
      if (!STOP.has(ch)) uni.add(ch)
      if (i && !(STOP.has(ch) && STOP.has(chars[i - 1]))) bi.add(chars[i - 1] + ch)
    })
  }
  return { uni: [...uni].slice(0, 40), bi: [...bi].slice(0, 40) }
}

export function rank(input: RankInput, limit = 12) {
  const moods = MOODS.filter((m) => input.moods?.includes(m.id))
  const wantTags = new Set(moods.flatMap((m) => m.tags ?? []))
  const grams = queryGrams(input.q ?? '')

  return loadPlaces(input.userId)
    .filter((p) => !input.excludeIds?.includes(p.id))
    .filter((p) => !input.kind || p.kinds.includes(input.kind))
    .filter((p) => !input.budget || !p.price || p.price <= input.budget * 1.15)
    .filter((p) => !input.headcount || input.headcount <= 4 || !p.groupMax || p.groupMax >= input.headcount)
    .map((p) => {
      const reasons: string[] = []
      let score = p.trust * 4 - p.stats.avoid * 0.8
      if (p.stats.must) reasons.push(`${p.stats.must} 位同事闭眼冲`)
      const hit = p.tags.filter((t) => wantTags.has(t))
      if (hit.length) { score += hit.length * 1.6; reasons.push(`对上了：${hit.join('、')}`) }
      if (wantTags.size && !hit.length) { score -= 1.5; reasons.push('口味没对上，靠口碑补位') }
      if (moods.some((m) => m.trending)) { score += Math.min(p.stats.week, 10) * 0.35; if (p.stats.week) reasons.push(`这周 ${p.stats.week} 人次在吃`) }
      else score += Math.min(p.stats.week, 10) * 0.08
      if (moods.some((m) => m.novelty)) { if (!p.mine.visits) { score += 1.8; reasons.push('你还没吃过') } else score -= 1.5 }
      if (moods.some((m) => m.cheap) && p.price) score += Math.max(0, (45 - p.price) / 12)
      if (moods.some((m) => m.rich) && p.price) score += Math.min(p.price, 200) / 60
      if (p.mine.lastAt && Date.now() - p.mine.lastAt < 3 * DAY) { score -= 2; reasons.push('你前两天刚吃过') }
      if (input.headcount && input.headcount > 4 && p.groupMax) reasons.push(`能坐 ${p.groupMax} 人`)
      if (grams.uni.length || grams.bi.length) {
        const hay = [p.name, p.cuisine, ...p.tags, ...p.topDishes.map((d) => d.name)].join(' ').toLowerCase()
        const bi = grams.bi.filter((g) => hay.includes(g)).length
        const uni = grams.uni.filter((g) => hay.includes(g)).length
        score += Math.min(bi * 1.5 + uni * 0.6, 6)
      }
      if (p.price && input.budget) reasons.push(`人均 ¥${p.price}，在预算内`)
      return { place: p, score, reasons: reasons.slice(0, 3) }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

// 口味搭子：按共同吃过的店上的态度算余弦相似度
export function tasteTwins(userId: string, limit = 3): Twin[] {
  const value: Record<Verdict, number> = { must: 2, ok: 1, avoid: -2 }
  const rows = all<{ user_id: string; place_id: number; v: number }>(`
    select user_id, place_id, v from (
      select user_id, place_id, case verdict when 'must' then ${value.must} when 'ok' then ${value.ok} else ${value.avoid} end v from reviews
      union all select user_id, place_id, 0.5 v from visits
    )`)
  const vec = new Map<string, Map<number, number>>()
  for (const r of rows) {
    const m = vec.get(r.user_id) ?? new Map<number, number>()
    // 同一家店取最强的态度
    const prev = m.get(r.place_id)
    if (prev === undefined || Math.abs(r.v) > Math.abs(prev)) m.set(r.place_id, r.v)
    vec.set(r.user_id, m)
  }
  const me = vec.get(userId)
  if (!me?.size) return []
  const users = new Map(all<{ id: string; name: string; dept: string | null }>('select id, name, dept from users').map((u) => [u.id, u]))
  const names = new Map(all<{ id: number; name: string }>('select id, name from places').map((p) => [p.id, p.name]))
  const out: Twin[] = []
  for (const [uid, other] of vec) {
    if (uid === userId) continue
    const shared = [...me.keys()].filter((k) => other.has(k))
    if (shared.length < 2) continue
    let dot = 0, a = 0, b = 0
    for (const k of shared) { dot += me.get(k)! * other.get(k)!; a += me.get(k)! ** 2; b += other.get(k)! ** 2 }
    const sim = a && b ? dot / Math.sqrt(a * b) : 0
    if (sim <= 0.2) continue
    const u = users.get(uid)
    if (!u) continue
    out.push({
      user: { id: u.id, name: u.name, dept: u.dept },
      similarity: sim * Math.min(1, shared.length / 4),
      shared: shared.length,
      suggestions: [...other].filter(([k, v]) => v >= 2 && !me.has(k)).slice(0, 3).map(([id]) => ({ id, name: names.get(id) ?? '' })),
    })
  }
  return out.sort((x, y) => y.similarity - x.similarity).slice(0, limit)
}

export const userById = (id: string) => {
  const u = get<{ id: string; name: string; dept: string | null }>('select id, name, dept from users where id = ?', id)
  return u ? { id: u.id, name: u.name, dept: u.dept } : null
}
