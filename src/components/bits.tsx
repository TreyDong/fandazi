import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'wouter'
import {
  Beef, Bike, CakeSlice, CloudRain, Coffee, Coins, CookingPot, Fish, Flame, Leaf, Moon, Salad, Soup, Sparkles, Store,
  ThumbsUp, TrendingUp, TriangleAlert, Users, Utensils, UtensilsCrossed, Wallet, Zap, type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { avatarColor } from '@/lib/format'
import type { Place, User } from '@/shared/types'
import { KINDS, VERDICTS, type Kind, type Verdict } from '@/shared/vocab'

export const VERDICT_STYLE: Record<Verdict, { icon: LucideIcon; cls: string; bar: string }> = {
  must: { icon: Flame, cls: 'text-success bg-success/10', bar: 'bg-success' },
  ok: { icon: ThumbsUp, cls: 'text-muted-foreground bg-muted', bar: 'bg-muted-foreground/30' },
  avoid: { icon: TriangleAlert, cls: 'text-destructive bg-destructive/10', bar: 'bg-destructive' },
}

export const MOOD_ICON: Record<string, LucideIcon> = {
  spicy: Flame, light: Leaf, fit: Salad, overtime: Moon, fast: Zap, rain: CloudRain,
  payday: Wallet, broke: Coins, new: Sparkles, hot: TrendingUp,
}
export const KIND_ICON: Record<Kind, LucideIcon> = { delivery: Bike, dine: Store, group: Users }

const CUISINE_ICON: [RegExp, LucideIcon][] = [
  [/咖啡|甜品|下午茶/, Coffee], [/蛋糕|烘焙/, CakeSlice], [/轻食|沙拉/, Salad], [/鱼|海鲜|日料|寿司/, Fish],
  [/粥|汤|面|粉/, Soup], [/火锅|川|湘|辣/, Flame], [/烧烤|烤|牛|肉/, Beef], [/快餐|家常/, CookingPot],
]
const HUES = [28, 45, 140, 170, 200, 260, 330, 12]

export function Cover({ place, className, rounded = 'rounded-2xl' }: { place: Pick<Place, 'id' | 'name' | 'cuisine' | 'cover'>; className?: string; rounded?: string }) {
  if (place.cover) {
    return <img src={place.cover} alt="" loading="lazy" className={cn('block w-full object-cover', rounded, className)} />
  }
  const Icon = CUISINE_ICON.find(([re]) => re.test(`${place.cuisine ?? ''}${place.name}`))?.[1] ?? UtensilsCrossed
  const hue = HUES[place.id % HUES.length]
  return (
    <div
      className={cn('grid w-full place-items-center', rounded, className)}
      style={{ background: `linear-gradient(135deg, oklch(0.93 0.06 ${hue}), oklch(0.82 0.11 ${hue + 25}))` }}
      aria-hidden
    >
      <Icon className="size-1/4 max-h-16 max-w-16 text-black/35" strokeWidth={1.5} />
    </div>
  )
}

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  const { icon: Icon, cls } = VERDICT_STYLE[verdict]
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', cls, className)}>
      <Icon className="size-3" aria-hidden />
      {VERDICTS[verdict]}
    </span>
  )
}

export function VerdictBar({ must, ok, avoid, compact }: { must: number; ok: number; avoid: number; compact?: boolean }) {
  const total = must + ok + avoid
  if (!total) return <p className="text-xs text-muted-foreground">还没有人评价</p>
  const parts: [Verdict, number][] = [['must', must], ['ok', ok], ['avoid', avoid]]
  return (
    <div className="space-y-1.5">
      <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {parts.map(([v, n]) => n > 0 && <span key={v} className={cn('rounded-full', VERDICT_STYLE[v].bar)} style={{ flexGrow: n }} />)}
      </div>
      {!compact && (
        <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
          {parts.map(([v, n]) => n > 0 && (
            <span key={v} className={cn(v === 'must' && 'text-success', v === 'avoid' && 'text-destructive')}>
              {VERDICTS[v]} <span className="num font-medium">{n}</span>
            </span>
          ))}
        </p>
      )}
    </div>
  )
}

export function UserAvatar({ user, size = 28, className }: { user: User; size?: number; className?: string }) {
  return (
    <span
      title={`${user.name}${user.dept ? `（${user.dept}）` : ''}`}
      className={cn('inline-grid shrink-0 place-items-center rounded-full font-semibold text-[#18181b]', className)}
      style={{ width: size, height: size, fontSize: size * 0.42, background: avatarColor(user.id) }}
      aria-hidden
    >
      {[...user.name][0]}
    </span>
  )
}

export function UserName({ user }: { user: User }) {
  return (
    <span className="font-medium">
      {user.name}
      {user.dept && <span className="ml-1.5 font-normal text-muted-foreground">{user.dept}</span>}
    </span>
  )
}

export function KindTags({ kinds, className }: { kinds: Kind[]; className?: string }) {
  return (
    <span className={cn('flex flex-wrap gap-1', className)}>
      {kinds.map((k) => {
        const Icon = KIND_ICON[k]
        return (
          <span key={k} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-secondary-foreground">
            <Icon className="size-3" aria-hidden />{KINDS[k]}
          </span>
        )
      })}
    </span>
  )
}

export function Chip({ pressed, className, ...props }: ComponentProps<'button'> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-all outline-none select-none focus-visible:ring-4 focus-visible:ring-ring/15 active:scale-[0.97] [&_svg]:size-4',
        pressed
          ? 'bg-foreground text-background shadow-soft'
          : 'bg-card text-foreground ring-1 ring-border hover:ring-foreground/25',
        className,
      )}
      {...props}
    />
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T
  options: { value: T; label: string; icon?: LucideIcon }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full bg-muted p-1">
      {options.map((o) => {
        const Icon = o.icon
        const on = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-all outline-none focus-visible:ring-4 focus-visible:ring-ring/15',
              on ? 'bg-card text-foreground shadow-soft' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {Icon && <Icon className="size-4" aria-hidden />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Notice({ tone = 'info', children, className }: { tone?: 'info' | 'warn' | 'error'; children: ReactNode; className?: string }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2 rounded-2xl px-4 py-3 text-sm',
        tone === 'info' && 'bg-card text-muted-foreground shadow-soft',
        tone === 'warn' && 'bg-warning/10 text-warning',
        tone === 'error' && 'bg-destructive/10 text-destructive',
        className,
      )}
    >
      {tone !== 'info' && <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />}
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-3xl bg-card p-5 shadow-soft', className)}>
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-2">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h1>
        {sub && <p className="mt-1.5 text-muted-foreground">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-2xl bg-surface', className)} aria-hidden />
}

export function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2 text-lg font-extrabold tracking-tight">
      <span className="grid size-9 place-items-center rounded-xl bg-brand text-brand-foreground"><Utensils className="size-5" aria-hidden /></span>
      饭搭子
    </Link>
  )
}
