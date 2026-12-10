import { Link } from 'wouter'
import { MapPin, Users } from 'lucide-react'
import { KindTags, UserAvatar, UserName, VerdictBadge, VerdictBar } from './bits'
import { ago } from '@/lib/format'
import type { FeedItem, Place } from '@/shared/types'

export function PlaceCard({ place }: { place: Place }) {
  const s = place.stats
  return (
    <Link
      href={`/places/${place.id}`}
      className="group flex flex-col gap-3 rounded-xl border bg-card p-4 outline-none transition-colors hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">{place.name}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[place.cuisine, place.distance].filter(Boolean).join('，')}
          </p>
        </div>
        {place.price != null && <span className="num shrink-0 text-sm">¥{place.price}<span className="text-xs text-muted-foreground">/人</span></span>}
      </div>
      <VerdictBar must={s.must} ok={s.ok} avoid={s.avoid} />
      {place.topDishes.length > 0 && (
        <p className="text-sm">
          <span className="text-muted-foreground">必点 </span>
          {place.topDishes.slice(0, 3).map((d) => d.name).join('、')}
        </p>
      )}
      {place.quote && (
        <blockquote className="border-l-2 border-stamp pl-2 text-sm text-muted-foreground">
          「{place.quote.content}」<span className="whitespace-nowrap">—{place.quote.user.name}</span>
        </blockquote>
      )}
      <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
        <KindTags kinds={place.kinds} />
        <span className="inline-flex items-center gap-1">
          <Users className="size-3.5" aria-hidden />
          <span className="num">{s.visitors}</span> 位同事吃过{place.mine.visits > 0 && '，含你'}
        </span>
      </footer>
    </Link>
  )
}

export function FeedCard({ item }: { item: FeedItem }) {
  return (
    <article className="mb-3 break-inside-avoid rounded-xl border bg-card p-4">
      <header className="flex items-center gap-2 text-sm">
        <UserAvatar user={item.user} />
        <div className="min-w-0 flex-1">
          <UserName user={item.user} />
          <p className="text-xs text-muted-foreground">{ago(item.createdAt)}{item.scene && `，${item.scene}`}</p>
        </div>
        <VerdictBadge verdict={item.verdict} />
      </header>
      <Link href={`/places/${item.place.id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline">
        <MapPin className="size-3.5 text-muted-foreground" aria-hidden />
        {item.place.name}
      </Link>
      {item.content && <p className="mt-1 text-sm leading-relaxed">{item.content}</p>}
      {item.dishes.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-1">
          {item.dishes.map((d) => <span key={d} className="rounded-sm bg-accent px-1.5 py-px text-xs text-accent-foreground">{d}</span>)}
        </p>
      )}
    </article>
  )
}
