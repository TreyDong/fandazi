import type { ComponentProps, ReactNode } from 'react'
import { Flame, ThumbsUp, TriangleAlert, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { avatarColor } from '@/lib/format'
import type { User } from '@/shared/types'
import { KINDS, VERDICTS, type Kind, type Verdict } from '@/shared/vocab'

export const VERDICT_STYLE: Record<Verdict, { icon: LucideIcon; cls: string; bar: string }> = {
  must: { icon: Flame, cls: 'text-success bg-success/10 border-success/30', bar: 'bg-success' },
  ok: { icon: ThumbsUp, cls: 'text-muted-foreground bg-muted border-border', bar: 'bg-muted-foreground/40' },
  avoid: { icon: TriangleAlert, cls: 'text-destructive bg-destructive/10 border-destructive/30', bar: 'bg-destructive' },
}

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  const { icon: Icon, cls } = VERDICT_STYLE[verdict]
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium', cls, className)}>
      <Icon className="size-3" aria-hidden />
      {VERDICTS[verdict]}
    </span>
  )
}

export function VerdictBar({ must, ok, avoid }: { must: number; ok: number; avoid: number }) {
  const total = must + ok + avoid
  if (!total) return <p className="text-xs text-muted-foreground">还没有人评价</p>
  const parts: [Verdict, number][] = [['must', must], ['ok', ok], ['avoid', avoid]]
  return (
    <div className="space-y-1">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        {parts.map(([v, n]) => n > 0 && <span key={v} className={VERDICT_STYLE[v].bar} style={{ width: `${(n / total) * 100}%` }} />)}
      </div>
      <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
        {parts.map(([v, n]) => n > 0 && (
          <span key={v} className={cn(v === 'must' && 'text-success', v === 'avoid' && 'text-destructive')}>
            {VERDICTS[v]} <span className="num">{n}</span>
          </span>
        ))}
      </p>
    </div>
  )
}

export function UserAvatar({ user, size = 28, className }: { user: User; size?: number; className?: string }) {
  return (
    <span
      title={`${user.name}${user.dept ? `（${user.dept}）` : ''}`}
      className={cn('inline-grid shrink-0 place-items-center rounded-full font-semibold text-[#1b2420]', className)}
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
      {user.dept && <span className="ml-1 font-normal text-muted-foreground">{user.dept}</span>}
    </span>
  )
}

export function KindTags({ kinds }: { kinds: Kind[] }) {
  return (
    <span className="flex gap-1">
      {kinds.map((k) => (
        <span key={k} className="rounded-sm bg-secondary px-1.5 py-px text-xs text-secondary-foreground">{KINDS[k]}</span>
      ))}
    </span>
  )
}

export function Chip({ pressed, className, ...props }: ComponentProps<'button'> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        'inline-flex h-8 items-center gap-1 rounded-md border px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40',
        pressed ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:border-foreground/40',
        className,
      )}
      {...props}
    />
  )
}

export function Notice({ tone = 'info', children, className }: { tone?: 'info' | 'warn' | 'error'; children: ReactNode; className?: string }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2 rounded-lg border px-3 py-2 text-sm',
        tone === 'info' && 'border-border bg-muted text-muted-foreground',
        tone === 'warn' && 'border-warning/40 bg-warning/10 text-warning',
        tone === 'error' && 'border-destructive/40 bg-destructive/10 text-destructive',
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
    <section className={cn('rounded-xl border bg-card p-4', className)}>
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  )
}
