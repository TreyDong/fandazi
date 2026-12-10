import type { Context, MiddlewareHandler } from 'hono'
import { getCookie } from 'hono/cookie'
import { now, run } from './db.ts'
import type { User } from '../src/shared/types.ts'

export const AUTH_MODE = process.env.AUTH_MODE === 'remote' ? 'remote' : 'dev'
export const DEV_COOKIE = 'fdz_user'

const env = (k: string, d = '') => process.env[k] ?? d
const pick = (obj: unknown, dotted: string): unknown =>
  dotted.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj)

const cache = new Map<string, { user: User | null; at: number }>()
const TTL = Number(env('AUTH_CACHE_SECONDS', '300')) * 1000

// remote 模式：把浏览器带来的 cookie / authorization 原样转给公司身份接口，按字段映射取出用户
async function remoteUser(c: Context): Promise<User | null> {
  const url = env('AUTH_VERIFY_URL')
  if (!url) throw new Error('AUTH_MODE=remote 需要配置 AUTH_VERIFY_URL')
  const forward = env('AUTH_FORWARD_HEADERS', 'cookie,authorization').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  const headers: Record<string, string> = { accept: 'application/json' }
  for (const h of forward) { const v = c.req.header(h); if (v) headers[h] = v }
  const key = JSON.stringify(headers)
  if (key === JSON.stringify({ accept: 'application/json' })) return null
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL) return hit.user

  const res = await fetch(url, { method: env('AUTH_VERIFY_METHOD', 'GET'), headers, signal: AbortSignal.timeout(5000) })
  let user: User | null = null
  if (res.ok) {
    const body = await res.json()
    const id = pick(body, env('AUTH_FIELD_ID', 'id'))
    const name = pick(body, env('AUTH_FIELD_NAME', 'name'))
    const dept = pick(body, env('AUTH_FIELD_DEPT', 'dept'))
    if (id != null && name != null) user = { id: String(id), name: String(name), dept: dept == null ? null : String(dept) }
  } else if (res.status !== 401 && res.status !== 403) {
    throw new Error(`身份接口返回 ${res.status}`)
  }
  cache.set(key, { user, at: Date.now() })
  return user
}

function devUser(c: Context): User | null {
  const raw = getCookie(c, DEV_COOKIE)
  if (!raw) return null
  try {
    const u = JSON.parse(decodeURIComponent(raw))
    return u?.id && u?.name ? { id: String(u.id), name: String(u.name), dept: u.dept ? String(u.dept) : null } : null
  } catch {
    return null
  }
}

export const upsertUser = (u: User) =>
  run(`insert into users(id, name, dept, created_at) values (?, ?, ?, ?)
       on conflict(id) do update set name = excluded.name, dept = excluded.dept`, u.id, u.name, u.dept, now())

export type AuthEnv = { Variables: { user: User | null } }

export const auth: MiddlewareHandler<AuthEnv> = async (c, next) => {
  const user = AUTH_MODE === 'remote' ? await remoteUser(c) : devUser(c)
  if (user) upsertUser(user)
  c.set('user', user)
  await next()
}

export const requireUser: MiddlewareHandler<AuthEnv> = async (c, next) => {
  if (!c.get('user')) return c.json({ error: 'unauthorized', loginUrl: env('AUTH_LOGIN_URL') || null }, 401)
  await next()
}
