import { Link } from 'wouter'
import { Flame, MapPin, Users } from 'lucide-react'
import { Cover, KindTags, UserAvatar, UserName, VerdictBadge, VerdictBar } from './bits'
import { ago } from '@/lib/format'
import type { FeedItem, Place } from '@/shared/types'

export function PlaceCard({ place }: { place: Place }) {
  const s = place.stats
  return (
    <Link
      href={`/places/${place.id}`}
      className="group flex flex-col overflow-hidden rounded-3xl bg-card shadow-soft outline-none transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift focus-visible:ring-4 focus-visible:ring-ring/15"
    >
      <div className="relative overflow-hidden">
        <Cover place={place} rounded="rounded-none" className="aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.04]" />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          {s.must > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-brand-foreground shadow-soft">
              <Flame className="size-3.5" aria-hidden />{s.must} 人闭眼冲
            </span>
          ) : <span />}
          {place.price != null && (
            <span className="num rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">¥{place.price}/人</span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="text-base font-semibold leading-snug">{place.name}</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{[place.cuisine, place.distance].filter(Boolean).join('，')}</p>
        </div>
        <VerdictBar must={s.must} ok={s.ok} avoid={s.avoid} />
        {place.quote && (
          <p className="line-clamp-2 text-sm text-muted-foreground">
            <span className="text-foreground">{place.quote.user.name}：</span>{place.quote.content}
          </p>
        )}
        <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
          <KindTags kinds={place.kinds} />
          <span className="inline-flex items-center gap-1">
            <Users className="size-3.5" aria-hidden /><span className="num">{s.visitors}</span> 人吃过
          </span>
        </footer>
      </div>
    </Link>
  )
}

export function MiniPlaceCard({ place, badge }: { place: Place; badge?: string }) {
  return (
    <Link
      href={`/places/${place.id}`}
      className="group relative block w-56 shrink-0 snap-start overflow-hidden rounded-3xl shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-ring/15"
    >
      <Cover place={place} rounded="rounded-none" className="aspect-[3/4] transition-transform duration-500 group-hover:scale-[1.05]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden />
      {badge && <span className="absolute left-3 top-3 rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-brand-foreground">{badge}</span>}
      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
        <p className="text-base font-semibold leading-snug">{place.name}</p>
        <p className="mt-0.5 text-xs text-white/80">{place.cuisine}{place.price != null && `，¥${place.price}`}，本周 {place.stats.week} 人次</p>
      </div>
    </Link>
  )
}

export function FeedCard({ item }: { item: FeedItem }) {
  return (
    <article className="mb-4 break-inside-avoid rounded-3xl bg-card p-5 shadow-soft">
      <header className="flex items-center gap-2.5 text-sm">
        <UserAvatar user={item.user} size={32} />
        <div className="min-w-0 flex-1 leading-tight">
          <UserName user={item.user} />
          <p className="mt-0.5 text-xs text-muted-foreground">{ago(item.createdAt)}{item.scene && `，${item.scene}`}</p>
        </div>
        <VerdictBadge verdict={item.verdict} />
      </header>
      {item.content && <p className="mt-3 text-[15px] leading-relaxed">{item.content}</p>}
      {item.dishes.length > 0 && (
        <p className="mt-3 flex flex-wrap gap-1.5">
          {item.dishes.map((d) => <span key={d} className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">{d}</span>)}
        </p>
      )}
      <Link href={`/places/${item.place.id}`} className="mt-4 flex items-center gap-3 rounded-2xl bg-muted p-2 pr-3 text-sm transition-colors hover:bg-surface">
        <Cover place={item.place} rounded="rounded-xl" className="size-10 shrink-0" />
        <span className="min-w-0 flex-1 truncate font-medium">{item.place.name}</span>
        <MapPin className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    </article>
  )
}

