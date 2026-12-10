import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'

const file = process.env.DB_PATH || path.resolve(import.meta.dirname, '../data/fandazi.db')
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(path.dirname(file), 'uploads')
mkdirSync(UPLOAD_DIR, { recursive: true })

export const db = new DatabaseSync(file)
db.exec(`
pragma journal_mode = wal;
pragma foreign_keys = on;
create table if not exists users(
  id text primary key, name text not null, dept text, created_at integer not null
);
create table if not exists places(
  id integer primary key autoincrement,
  name text not null,
  kinds text not null default '["delivery"]',
  cuisine text, area text, distance text, price integer, platform text,
  tags text not null default '[]', group_max integer, note text,
  created_by text references users(id), created_at integer not null
);
create table if not exists reviews(
  id integer primary key autoincrement,
  place_id integer not null references places(id) on delete cascade,
  user_id text not null references users(id),
  verdict text not null check (verdict in ('must','ok','avoid')),
  dishes text not null default '[]', price integer, scene text, content text,
  created_at integer not null
);
create table if not exists visits(
  id integer primary key autoincrement,
  place_id integer not null references places(id) on delete cascade,
  user_id text not null references users(id),
  created_at integer not null
);
create table if not exists events(
  id integer primary key autoincrement,
  title text not null, owner_id text not null references users(id),
  date text, headcount integer, budget integer, notes text,
  status text not null default 'open', final_place_id integer references places(id),
  created_at integer not null
);
create table if not exists event_candidates(
  event_id integer not null references events(id) on delete cascade,
  place_id integer not null references places(id) on delete cascade,
  added_by text not null, reason text, created_at integer not null,
  primary key (event_id, place_id)
);
create table if not exists event_votes(
  event_id integer not null references events(id) on delete cascade,
  place_id integer not null references places(id) on delete cascade,
  user_id text not null references users(id),
  primary key (event_id, place_id, user_id)
);
create index if not exists reviews_place on reviews(place_id);
create index if not exists visits_place on visits(place_id, created_at);
`)

const cols = db.prepare('pragma table_info(places)').all() as { name: string }[]
if (!cols.some((c) => c.name === 'cover')) db.exec('alter table places add column cover text')

export const all = <T>(sql: string, ...p: SQLInputValue[]) => db.prepare(sql).all(...p) as T[]
export const get = <T>(sql: string, ...p: SQLInputValue[]) => db.prepare(sql).get(...p) as T | undefined
export const run = (sql: string, ...p: SQLInputValue[]) => db.prepare(sql).run(...p)

export function tx<T>(fn: () => T): T {
  db.exec('begin')
  try {
    const r = fn()
    db.exec('commit')
    return r
  } catch (e) {
    db.exec('rollback')
    throw e
  }
}

export const now = () => Date.now()
export const parseList = (s: unknown): string[] => {
  try {
    const v = JSON.parse(String(s ?? '[]'))
    return Array.isArray(v) ? v.map(String) : []
  } catch {
    return []
  }
}
