import type { Kind, Verdict } from './vocab.ts'

export type User = { id: string; name: string; dept: string | null }

export type PlaceStats = {
  must: number
  ok: number
  avoid: number
  reviews: number
  visits: number
  visitors: number
  week: number
  lastAt: number | null
}

export type Quote = { content: string; verdict: Verdict; user: User; createdAt: number }

export type Place = {
  id: number
  name: string
  kinds: Kind[]
  cuisine: string | null
  area: string | null
  distance: string | null
  price: number | null
  platform: string | null
  tags: string[]
  groupMax: number | null
  note: string | null
  cover: string | null
  createdAt: number
  stats: PlaceStats
  trust: number
  topDishes: { name: string; count: number }[]
  quote: Quote | null
  mine: { visits: number; lastAt: number | null }
}

export type Review = {
  id: number
  placeId: number
  verdict: Verdict
  dishes: string[]
  price: number | null
  scene: string | null
  content: string | null
  createdAt: number
  user: User
}

export type FeedItem = Review & { place: Pick<Place, 'id' | 'name' | 'cuisine' | 'kinds' | 'cover'> }

export type Pick_ = { place: Place; reasons: string[]; line?: string }

export type PickResult = { source: 'ai' | 'rule'; headline: string; picks: Pick_[]; aiError?: string }

export type Twin = {
  user: User
  similarity: number
  shared: number
  suggestions: { id: number; name: string }[]
}

export type EventCandidate = {
  place: Place
  reason: string | null
  addedBy: User
  voters: User[]
}

export type DinnerEvent = {
  id: number
  title: string
  date: string | null
  headcount: number | null
  budget: number | null
  notes: string | null
  status: 'open' | 'closed'
  owner: User
  finalPlaceId: number | null
  createdAt: number
  candidates: EventCandidate[]
  voterCount: number
}

export type AppConfig = {
  ai: { enabled: boolean; model: string | null }
  auth: { mode: 'dev' | 'remote'; loginUrl: string | null }
}
