import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { deleteCookie, setCookie } from 'hono/cookie'
import { streamSSE } from 'hono/streaming'
import { aiEnabled, aiModel, buildContext, complete, extractJson, placeLine, stream, type ChatMessage } from './ai.ts'
import { auth, AUTH_MODE, DEV_COOKIE, requireUser, upsertUser, type AuthEnv } from './auth.ts'
import { all, get, now, run, tx, UPLOAD_DIR } from './db.ts'
import { loadPlaces, rank, REVIEW_SELECT, tasteTwins, toReview, toUser } from './domain.ts'
import { seedIfEmpty } from './seed.ts'
import type { AppConfig, DinnerEvent, FeedItem, PickResult, User } from '../src/shared/types.ts'
import { KINDS, TAGS, type Kind, type Verdict } from '../src/shared/vocab.ts'

seedIfEmpty()

const app = new Hono<AuthEnv>()
const api = new Hono<AuthEnv>()

const KIND_KEYS = Object.keys(KINDS) as Kind[]
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '') || null
const int = (v: unknown) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)))
const list = (v: unknown, max = 8) => (Array.isArray(v) ? v.map((x) => String(x).trim().slice(0, 20)).filter(Boolean).slice(0, max) : [])
const body = async (c: { req: { json: () => Promise<unknown> } }) => ((await c.req.json().catch(() => ({}))) ?? {}) as Record<string, any>
const me = (c: { get: (k: 'user') => User | null }) => c.get('user')!

api.use('*', auth)

api.get('/config', (c) =>
  c.json<AppConfig>({
    ai: { enabled: aiEnabled(), model: aiModel() },
    auth: { mode: AUTH_MODE, loginUrl: process.env.AUTH_LOGIN_URL || null },
  }),
)

api.get('/me', (c) => c.json({ user: c.get('user') }))

api.post('/dev-login', async (c) => {
  if (AUTH_MODE !== 'dev') return c.json({ error: '当前不是开发登录模式' }, 400)
  const b = await body(c)
  const name = str(b.name, 20)
  if (!name) return c.json({ error: '花名不能为空' }, 400)
  const user: User = { id: `dev:${name}`, name, dept: str(b.dept, 20) }
  upsertUser(user)
  setCookie(c, DEV_COOKIE, encodeURIComponent(JSON.stringify(user)), { path: '/', httpOnly: true, sameSite: 'Lax', maxAge: 60 * 60 * 24 * 365 })
  return c.json({ user })
})

api.post('/logout', (c) => {
  deleteCookie(c, DEV_COOKIE, { path: '/' })
  return c.json({ ok: true })
})

api.use('*', requireUser)

// ---------- 店铺 ----------
api.get('/places', (c) => {
  const { kind, q, tag, sort = 'trust' } = c.req.query()
  let places = loadPlaces(me(c).id)
  if (kind && KIND_KEYS.includes(kind as Kind)) places = places.filter((p) => p.kinds.includes(kind as Kind))
  if (tag) places = places.filter((p) => p.tags.includes(tag))
  if (q) {
    const w = q.trim()
    places = places.filter((p) => [p.name, p.cuisine, p.area, ...p.tags, ...p.topDishes.map((d) => d.name)].join(' ').includes(w))
  }
  const sorters: Record<string, (a: (typeof places)[0], b: (typeof places)[0]) => number> = {
    trust: (a, b) => b.trust - a.trust || b.stats.visits - a.stats.visits,
    hot: (a, b) => b.stats.week - a.stats.week || b.stats.visits - a.stats.visits,
    cheap: (a, b) => (a.price ?? 999) - (b.price ?? 999),
    new: (a, b) => b.createdAt - a.createdAt,
  }
  return c.json({ places: places.sort(sorters[sort] ?? sorters.trust) })
})

api.get('/places/:id', (c) => {
  const id = Number(c.req.param('id'))
  const [place] = loadPlaces(me(c).id, [id])
  if (!place) return c.json({ error: '没有这家店' }, 404)
  const reviews = all<Parameters<typeof toReview>[0]>(`${REVIEW_SELECT} where r.place_id = ? order by r.created_at desc`, id).map(toReview)
  const visitors = all<{ user_id: string; name: string; dept: string | null; n: number; last: number }>(`
    select t.user_id, u.name, u.dept, count(*) n, max(t.created_at) last from (
      select user_id, created_at from visits where place_id = ? union all select user_id, created_at from reviews where place_id = ?
    ) t join users u on u.id = t.user_id group by t.user_id order by last desc limit 24`, id, id)
  return c.json({ place, reviews, visitors: visitors.map((v) => ({ ...toUser(v), count: v.n, lastAt: v.last })) })
})

api.post('/places', async (c) => {
  const b = await body(c)
  const name = str(b.name, 40)
  if (!name) return c.json({ error: '店名不能为空' }, 400)
  const kinds = list(b.kinds).filter((k) => KIND_KEYS.includes(k as Kind))
  if (!kinds.length) return c.json({ error: '至少选一个场景' }, 400)
  const dup = get<{ id: number }>('select id from places where name = ?', name)
  if (dup) return c.json({ error: '这家店已经有人加过了', id: dup.id }, 409)
  const user = me(c)
  const id = tx(() => {
    const r = run(
      `insert into places(name, kinds, cuisine, area, distance, price, platform, tags, group_max, note, created_by, created_at)
       values (?,?,?,?,?,?,?,?,?,?,?,?)`,
      name, JSON.stringify(kinds), str(b.cuisine, 20), str(b.area, 40), str(b.distance, 20), int(b.price),
      str(b.platform, 20), JSON.stringify(list(b.tags, 10)), int(b.groupMax), str(b.note, 200), user.id, now(),
    )
    const pid = Number(r.lastInsertRowid)
    if (b.review?.verdict) insertReview(pid, user.id, b.review)
    return pid
  })
  return c.json({ id })
})

function insertReview(placeId: number, userId: string, b: Record<string, unknown>) {
  const verdict = b.verdict as Verdict
  if (!['must', 'ok', 'avoid'].includes(verdict)) throw new HttpError(400, '请选择评价：闭眼冲 / 还行 / 踩雷')
  return run(
    `insert into reviews(place_id, user_id, verdict, dishes, price, scene, content, created_at) values (?,?,?,?,?,?,?,?)`,
    placeId, userId, verdict, JSON.stringify(list(b.dishes, 6)), int(b.price), str(b.scene, 10), str(b.content, 300), now(),
  )
}

class HttpError extends Error {
  status: 400 | 404
  constructor(status: 400 | 404, message: string) { super(message); this.status = status }
}

api.post('/places/:id/reviews', async (c) => {
  const id = Number(c.req.param('id'))
  if (!get('select id from places where id = ?', id)) return c.json({ error: '没有这家店' }, 404)
  insertReview(id, me(c).id, await body(c))
  return c.json({ ok: true })
})

api.post('/places/:id/visits', (c) => {
  const id = Number(c.req.param('id'))
  if (!get('select id from places where id = ?', id)) return c.json({ error: '没有这家店' }, 404)
  run('insert into visits(place_id, user_id, created_at) values (?,?,?)', id, me(c).id, now())
  return c.json({ ok: true })
})

const IMAGE_EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }

// 店铺封面：前端直接把图片文件当请求体发过来，不走 multipart
api.post('/places/:id/cover', async (c) => {
  const id = Number(c.req.param('id'))
  if (!get('select id from places where id = ?', id)) return c.json({ error: '没有这家店' }, 404)
  const ext = IMAGE_EXT[(c.req.header('content-type') ?? '').split(';')[0]]
  if (!ext) return c.json({ error: '只支持 JPG、PNG、WebP、GIF 图片' }, 400)
  const buf = Buffer.from(await c.req.arrayBuffer())
  if (buf.length > 5 * 1024 * 1024) return c.json({ error: '图片不能超过 5MB' }, 400)
  const name = `p${id}-${now()}.${ext}`
  writeFileSync(path.join(UPLOAD_DIR, name), buf)
  run('update places set cover = ? where id = ?', `/uploads/${name}`, id)
  return c.json({ cover: `/uploads/${name}` })
})

api.get('/vocab', (c) => c.json({ tags: TAGS, cuisines: all<{ cuisine: string }>('select distinct cuisine from places where cuisine is not null').map((r) => r.cuisine) }))

// ---------- 动态与榜单 ----------
api.get('/feed', (c) => {
  const limit = Math.min(Number(c.req.query('limit') ?? 30), 100)
  const rows = all<Parameters<typeof toReview>[0] & { place_name: string; cuisine: string | null; kinds: string; cover: string | null }>(`
    select r.*, u.name, u.dept, p.name place_name, p.cuisine, p.kinds, p.cover
    from reviews r join users u on u.id = r.user_id join places p on p.id = r.place_id
    order by r.created_at desc limit ?`, limit)
  return c.json({
    feed: rows.map<FeedItem>((r) => ({ ...toReview(r), place: { id: r.place_id, name: r.place_name, cuisine: r.cuisine, kinds: JSON.parse(r.kinds), cover: r.cover } })),
  })
})

api.get('/boards', (c) => {
  const places = loadPlaces(me(c).id)
  const hot = [...places].filter((p) => p.stats.week).sort((a, b) => b.stats.week - a.stats.week).slice(0, 6)
  const avoid = places.filter((p) => p.stats.avoid >= 2 && p.stats.avoid >= p.stats.must).sort((a, b) => b.stats.avoid - a.stats.avoid).slice(0, 4)
  const counts = get<{ places: number; reviews: number; people: number }>(`
    select (select count(*) from places) places, (select count(*) from reviews) reviews,
           (select count(distinct user_id) from (select user_id from reviews union select user_id from visits)) people`)
  const mine = get<{ n: number }>('select count(*) n from (select id from visits where user_id = ? union all select id from reviews where user_id = ?)', me(c).id, me(c).id)
  return c.json({ hot, avoid, counts, mine: mine?.n ?? 0, twins: tasteTwins(me(c).id) })
})

// ---------- 今天吃什么 ----------
api.post('/pick', async (c) => {
  const b = await body(c)
  const user = me(c)
  const input = {
    userId: user.id,
    kind: KIND_KEYS.includes(b.kind) ? (b.kind as Kind) : undefined,
    moods: list(b.moods, 10),
    budget: int(b.budget) ?? undefined,
    headcount: int(b.headcount) ?? undefined,
    q: str(b.note, 200) ?? undefined,
    excludeIds: Array.isArray(b.excludeIds) ? b.excludeIds.map(Number) : undefined,
  }
  const ranked = rank(input, 12)
  if (!ranked.length) return c.json<PickResult>({ source: 'rule', headline: '条件太苛刻，一家都没剩下。放宽预算或少选几个状态试试。', picks: [] })

  const fallback: PickResult = {
    source: 'rule',
    headline: ranked[0].place.stats.must ? `就它了，${ranked[0].place.stats.must} 个同事替你试过毒。` : '按同事口碑和你的状态，排出来是这几家。',
    picks: ranked.slice(0, 3).map((r) => ({ place: r.place, reasons: r.reasons })),
  }
  if (!aiEnabled()) return c.json(fallback)

  try {
    const text = await complete([
      { role: 'system', content: buildContext(user, input) },
      {
        role: 'user',
        content: `${input.q ? `补充：${input.q}\n` : ''}从平台数据里挑 3 家，第一家是你最推荐的。只输出 JSON：{"headline":"一句话结论，20字以内，带点态度","picks":[{"id":店铺ID,"line":"一句理由，30字以内，引用同事反馈"}]}`,
      },
    ])
    const parsed = extractJson<{ headline?: string; picks?: { id: number; line?: string }[] }>(text)
    const byId = new Map(ranked.map((r) => [r.place.id, r]))
    const all_ = loadPlaces(user.id)
    const picks = (parsed?.picks ?? [])
      .map((p) => {
        const r = byId.get(Number(p.id))
        const place = r?.place ?? all_.find((x) => x.id === Number(p.id))
        return place ? { place, reasons: r?.reasons ?? [], line: p.line } : null
      })
      .filter((x) => x !== null)
      .slice(0, 3)
    if (!picks.length) return c.json({ ...fallback, aiError: '模型没有给出有效店铺，已按口碑规则排序' })
    return c.json<PickResult>({ source: 'ai', headline: parsed?.headline || fallback.headline, picks })
  } catch (e) {
    return c.json({ ...fallback, aiError: (e as Error).message })
  }
})

// ---------- AI 问问 ----------
api.post('/ai/chat', async (c) => {
  const b = await body(c)
  const user = me(c)
  const history = (Array.isArray(b.messages) ? b.messages : [])
    .filter((m: ChatMessage) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-12) as ChatMessage[]
  const last = [...history].reverse().find((m) => m.role === 'user')
  if (!last) return c.json({ error: '先说点什么' }, 400)
  const eventId = int(b.eventId)
  const extra = eventId ? eventBrief(eventId) : ''
  const ctx = buildContext(user, { userId: user.id, q: history.filter((m) => m.role === 'user').map((m) => m.content).join(' ') }, extra)

  if (!aiEnabled()) {
    const top = rank({ userId: user.id, q: last.content }, 3)
    return streamSSE(c, async (s) => {
      await s.writeSSE({ event: 'delta', data: JSON.stringify(`还没接上公司模型（管理员配置 AI_BASE_URL / AI_MODEL 后就能聊）。先按同事口碑给你排几家：\n\n${top.map((r) => `- [[${r.place.id}]] ${r.reasons.join('，') || '口碑稳定'}`).join('\n')}`) })
      await s.writeSSE({ event: 'done', data: JSON.stringify({ source: 'rule' }) })
    })
  }
  return streamSSE(c, async (s) => {
    const ac = new AbortController()
    s.onAbort(() => ac.abort())
    try {
      for await (const d of stream([{ role: 'system', content: ctx }, ...history], ac.signal)) await s.writeSSE({ event: 'delta', data: JSON.stringify(d) })
      await s.writeSSE({ event: 'done', data: JSON.stringify({ source: 'ai' }) })
    } catch (e) {
      if (!ac.signal.aborted) await s.writeSSE({ event: 'error', data: JSON.stringify((e as Error).message) })
    }
  })
})

// ---------- 饭局 ----------
function loadEvent(id: number, userId: string): DinnerEvent | null {
  const e = get<{ id: number; title: string; date: string | null; headcount: number | null; budget: number | null; notes: string | null; status: 'open' | 'closed'; owner_id: string; final_place_id: number | null; created_at: number; name: string; dept: string | null }>(
    'select e.*, u.name, u.dept from events e join users u on u.id = e.owner_id where e.id = ?', id)
  if (!e) return null
  const cands = all<{ place_id: number; reason: string | null; added_by: string; name: string; dept: string | null }>(
    'select c.place_id, c.reason, c.added_by, u.name, u.dept from event_candidates c join users u on u.id = c.added_by where c.event_id = ? order by c.created_at', id)
  const votes = all<{ place_id: number; user_id: string; name: string; dept: string | null }>(
    'select v.place_id, v.user_id, u.name, u.dept from event_votes v join users u on u.id = v.user_id where v.event_id = ?', id)
  const places = new Map(loadPlaces(userId, cands.map((x) => x.place_id)).map((p) => [p.id, p]))
  return {
    id: e.id, title: e.title, date: e.date, headcount: e.headcount, budget: e.budget, notes: e.notes, status: e.status,
    owner: { id: e.owner_id, name: e.name, dept: e.dept }, finalPlaceId: e.final_place_id, createdAt: e.created_at,
    voterCount: new Set(votes.map((v) => v.user_id)).size,
    candidates: cands.filter((x) => places.has(x.place_id)).map((x) => ({
      place: places.get(x.place_id)!, reason: x.reason,
      addedBy: { id: x.added_by, name: x.name, dept: x.dept },
      voters: votes.filter((v) => v.place_id === x.place_id).map(toUser),
    })).sort((a, b) => b.voters.length - a.voters.length),
  }
}

function eventBrief(id: number) {
  const e = get<{ title: string; date: string | null; headcount: number | null; budget: number | null; notes: string | null }>('select * from events where id = ?', id)
  if (!e) return ''
  const cands = all<{ place_id: number; votes: number }>(
    `select c.place_id, (select count(*) from event_votes v where v.event_id = c.event_id and v.place_id = c.place_id) votes from event_candidates c where c.event_id = ?`, id)
  const places = new Map(loadPlaces(null, cands.map((x) => x.place_id)).map((p) => [p.id, p]))
  return [
    `正在讨论的饭局：「${e.title}」${e.date ? `，时间 ${e.date}` : ''}${e.headcount ? `，${e.headcount} 人` : ''}${e.budget ? `，人均 ¥${e.budget}` : ''}${e.notes ? `，备注：${e.notes}` : ''}`,
    ...cands.map((x) => (places.has(x.place_id) ? `候选（${x.votes} 票）：${placeLine(places.get(x.place_id)!)}` : '')),
  ].filter(Boolean).join('\n')
}

api.get('/events', (c) => {
  const rows = all<{ id: number }>('select id from events order by status = \'closed\', created_at desc limit 50')
  return c.json({ events: rows.map((r) => loadEvent(r.id, me(c).id)).filter(Boolean) })
})

api.post('/events', async (c) => {
  const b = await body(c)
  const title = str(b.title, 40)
  if (!title) return c.json({ error: '给饭局起个名字' }, 400)
  const r = run('insert into events(title, owner_id, date, headcount, budget, notes, created_at) values (?,?,?,?,?,?,?)',
    title, me(c).id, str(b.date, 40), int(b.headcount), int(b.budget), str(b.notes, 200), now())
  return c.json({ id: Number(r.lastInsertRowid) })
})

api.get('/events/:id', (c) => {
  const e = loadEvent(Number(c.req.param('id')), me(c).id)
  return e ? c.json({ event: e }) : c.json({ error: '没有这个饭局' }, 404)
})

api.post('/events/:id/candidates', async (c) => {
  const id = Number(c.req.param('id'))
  const { placeId, reason } = await body(c)
  if (!get('select id from events where id = ? and status = \'open\'', id)) return c.json({ error: '饭局不存在或已定' }, 400)
  if (!get('select id from places where id = ?', Number(placeId))) return c.json({ error: '没有这家店' }, 404)
  run('insert or ignore into event_candidates(event_id, place_id, added_by, reason, created_at) values (?,?,?,?,?)', id, Number(placeId), me(c).id, str(reason, 120), now())
  return c.json({ event: loadEvent(id, me(c).id) })
})

api.post('/events/:id/votes', async (c) => {
  const id = Number(c.req.param('id'))
  const placeId = Number((await body(c)).placeId)
  if (!get('select id from events where id = ? and status = \'open\'', id)) return c.json({ error: '饭局不存在或已定' }, 400)
  const uid = me(c).id
  const had = get('select 1 from event_votes where event_id = ? and place_id = ? and user_id = ?', id, placeId, uid)
  if (had) run('delete from event_votes where event_id = ? and place_id = ? and user_id = ?', id, placeId, uid)
  else run('insert into event_votes(event_id, place_id, user_id) values (?,?,?)', id, placeId, uid)
  return c.json({ event: loadEvent(id, uid) })
})

api.post('/events/:id/suggest', async (c) => {
  const id = Number(c.req.param('id'))
  const e = get<{ headcount: number | null; budget: number | null; notes: string | null; title: string; status: string }>('select * from events where id = ?', id)
  if (!e || e.status !== 'open') return c.json({ error: '饭局不存在或已定' }, 400)
  const user = me(c)
  const existing = all<{ place_id: number }>('select place_id from event_candidates where event_id = ?', id).map((r) => r.place_id)
  const input = { userId: user.id, kind: 'group' as Kind, budget: e.budget ?? undefined, headcount: e.headcount ?? undefined, q: `${e.title} ${e.notes ?? ''}`, excludeIds: existing }
  const ranked = rank(input, 10)
  let picks = ranked.slice(0, 3).map((r) => ({ id: r.place.id, reason: r.reasons.join('，') || '聚餐口碑不错' }))
  let source: 'ai' | 'rule' = 'rule'
  let aiError: string | undefined
  if (aiEnabled() && ranked.length) {
    try {
      const text = await complete([
        { role: 'system', content: buildContext(user, input, eventBrief(id)) },
        { role: 'user', content: '为这个饭局再挑 3 家没在候选里的店，考虑人数、预算、能不能坐下、聊天氛围。只输出 JSON：{"picks":[{"id":店铺ID,"reason":"30字以内理由"}]}' },
      ])
      const ok = new Set(ranked.map((r) => r.place.id))
      const parsed = extractJson<{ picks?: { id: number; reason?: string }[] }>(text)?.picks?.filter((p) => ok.has(Number(p.id)))
      if (parsed?.length) { picks = parsed.slice(0, 3).map((p) => ({ id: Number(p.id), reason: p.reason ?? '' })); source = 'ai' }
      else aiError = '模型没有给出有效店铺，已按口碑规则挑选'
    } catch (err) { aiError = (err as Error).message }
  }
  for (const p of picks) run('insert or ignore into event_candidates(event_id, place_id, added_by, reason, created_at) values (?,?,?,?,?)', id, p.id, user.id, `${source === 'ai' ? '饭搭子' : '口碑规则'}：${p.reason}`, now())
  return c.json({ event: loadEvent(id, user.id), source, aiError, added: picks.length })
})

api.post('/events/:id/close', async (c) => {
  const id = Number(c.req.param('id'))
  const e = get<{ owner_id: string }>('select owner_id from events where id = ?', id)
  if (!e) return c.json({ error: '没有这个饭局' }, 404)
  if (e.owner_id !== me(c).id) return c.json({ error: '只有发起人能拍板' }, 403)
  const { placeId } = await body(c)
  run('update events set status = \'closed\', final_place_id = ? where id = ?', int(placeId), id)
  return c.json({ event: loadEvent(id, me(c).id) })
})

api.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ error: err.message }, err.status)
  console.error(err)
  return c.json({ error: err.message || '服务出错了' }, 500)
})

app.route('/api', api)
app.use('/uploads/*', serveStatic({ root: path.relative(process.cwd(), UPLOAD_DIR), rewriteRequestPath: (p) => p.replace(/^\/uploads/, '') }))
app.use('/seed-covers/*', serveStatic({ root: path.relative(process.cwd(), import.meta.dirname) }))

const dist = path.resolve(import.meta.dirname, '../dist')
if (existsSync(dist)) {
  const root = path.relative(process.cwd(), dist)
  app.use('/*', serveStatic({ root }))
  app.get('*', serveStatic({ root, path: 'index.html' }))
}

const port = Number(process.env.PORT ?? 8787)
serve({ fetch: app.fetch, port, hostname: process.env.HOST ?? '0.0.0.0' }, () => console.log(`饭搭子已启动：http://localhost:${port}`))
