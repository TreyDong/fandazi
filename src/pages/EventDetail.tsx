import { useMemo, useState } from 'react'
import { Link } from 'wouter'
import { toast } from 'sonner'
import { ArrowLeft, CalendarDays, Crown, Link2, MessageCircle, Search, Sparkles, ThumbsUp, Users, Wallet } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Cover, Notice, Skeleton, UserAvatar, VerdictBar } from '@/components/bits'
import { api, useApi } from '@/lib/api'
import { useSession } from '@/lib/session'
import { cn } from '@/lib/utils'
import type { DinnerEvent, Place } from '@/shared/types'

type ActResult = { event: DinnerEvent; source?: string; aiError?: string }

export default function EventDetail({ id }: { id: number }) {
  const { user, config } = useSession()
  const { data, error, setData } = useApi<{ event: DinnerEvent }>(`/events/${id}`)
  const places = useApi<{ places: Place[] }>('/places?kind=group')
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const e = data?.event
  const candidateIds = useMemo(() => new Set(e?.candidates.map((c) => c.place.id)), [e])
  const matches = (places.data?.places ?? []).filter((p) => !candidateIds.has(p.id) && (!q || p.name.includes(q) || p.cuisine?.includes(q))).slice(0, 6)

  if (error) return <Notice tone="error">{error}</Notice>
  if (!e) return <div className="space-y-4"><Skeleton className="h-40 rounded-[28px]" /><Skeleton className="h-32 rounded-3xl" /></div>
  const open = e.status === 'open'
  const isOwner = e.owner.id === user.id
  const totalVotes = e.candidates.reduce((n, c) => n + c.voters.length, 0)

  const act = async (key: string, path: string, body: unknown, ok?: (r: ActResult) => void) => {
    setBusy(key)
    try {
      const r = await api<ActResult>(path, { body })
      setData({ event: r.event })
      ok?.(r)
    } catch (err) { toast.error((err as Error).message) } finally { setBusy(null) }
  }

  const share = () =>
    navigator.clipboard.writeText(location.href).then(
      () => { setCopied(true); setTimeout(() => setCopied(false), 2000) },
      () => toast.error('复制失败，手动复制地址栏吧'),
    )

  return (
    <div className="space-y-8">
      <Link href="/events" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden />饭局</Link>

      <header className="flex flex-wrap items-end justify-between gap-6 rounded-[32px] bg-brand p-6 text-brand-foreground md:p-8">
        <div className="space-y-3">
          <span className="inline-block rounded-full bg-black/10 px-3 py-1 text-xs font-semibold">{open ? '投票中' : '已拍板'}</span>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{e.title}</h1>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {e.date && <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden />{e.date}</span>}
            {e.headcount && <span className="inline-flex items-center gap-1.5"><Users className="size-4" aria-hidden />{e.headcount} 人</span>}
            {e.budget && <span className="inline-flex items-center gap-1.5"><Wallet className="size-4" aria-hidden />人均 ¥{e.budget}</span>}
            <span className="inline-flex items-center gap-1.5"><UserAvatar user={e.owner} size={20} />{e.owner.name} 发起</span>
          </p>
          {e.notes && <p className="text-sm opacity-80">注意：{e.notes}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="border-black/15 bg-white/60 hover:bg-white" onClick={share} aria-live="polite">
            <Link2 data-icon="inline-start" aria-hidden />{copied ? '已复制' : '复制投票链接'}
          </Button>
          <Link href={`/ask?event=${e.id}&q=${encodeURIComponent('这个饭局去哪家最合适？')}`} className={cn(buttonVariants(), 'bg-[#18181b] text-white hover:bg-[#18181b]/85')}>
            <MessageCircle data-icon="inline-start" aria-hidden />问饭搭子
          </Link>
        </div>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold tracking-tight">候选 <span className="num text-muted-foreground">{e.candidates.length}</span></h2>
            {open && (
              <Button
                onClick={() => act('suggest', `/events/${id}/suggest`, {}, (r) => {
                  if (r.aiError) toast.warning(`AI 没接上，按口碑规则挑的：${r.aiError}`)
                  else toast.success(r.source === 'ai' ? '饭搭子挑了几家，放进候选了' : '按同事口碑挑了几家，放进候选了')
                })}
                disabled={busy === 'suggest'}
              >
                <Sparkles data-icon="inline-start" aria-hidden />
                {busy === 'suggest' ? '正在挑…' : config.ai.enabled ? '让饭搭子挑几家' : '按口碑补几家'}
              </Button>
            )}
          </div>
          {!e.candidates.length && <Notice>还没有候选。从右边提名，或者让饭搭子先挑几家。</Notice>}
          <ol className="space-y-3">
            {e.candidates.map((c) => {
              const voted = c.voters.some((v) => v.id === user.id)
              const final = c.place.id === e.finalPlaceId
              const pct = totalVotes ? Math.round((c.voters.length / totalVotes) * 100) : 0
              return (
                <li key={c.place.id} className={cn('flex gap-4 rounded-3xl bg-card p-4 shadow-soft', final && 'ring-2 ring-success')}>
                  <Link href={`/places/${c.place.id}`} className="shrink-0">
                    <Cover place={c.place} rounded="rounded-2xl" className="size-24 sm:size-28" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={`/places/${c.place.id}`} className="inline-flex items-center gap-1.5 text-base font-bold hover:underline">
                          {final && <Crown className="size-4 text-success" aria-label="已选定" />}{c.place.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {[c.place.cuisine, c.place.price != null && `¥${c.place.price}/人`, c.place.groupMax && `能坐 ${c.place.groupMax} 人`].filter(Boolean).join('，')}
                        </p>
                      </div>
                      {open && (
                        <div className="flex gap-1.5">
                          {isOwner && (
                            <Button size="sm" variant="ghost" onClick={() => act('close', `/events/${id}/close`, { placeId: c.place.id }, () => toast.success(`定了，就去${c.place.name}`))}>
                              就定这家
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant={voted ? 'default' : 'outline'}
                            aria-pressed={voted}
                            disabled={busy === `v${c.place.id}`}
                            onClick={() => act(`v${c.place.id}`, `/events/${id}/votes`, { placeId: c.place.id })}
                          >
                            <ThumbsUp data-icon="inline-start" aria-hidden />{voted ? '已投' : '投它'}
                          </Button>
                        </div>
                      )}
                    </div>
                    {c.reason && <p className="text-sm">{c.reason}</p>}
                    <div className="max-w-56"><VerdictBar {...c.place.stats} compact /></div>
                    <div className="mt-auto flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="num w-14 text-right text-xs font-semibold">{c.voters.length} 票</span>
                      <span className="flex -space-x-1.5">
                        {c.voters.slice(0, 5).map((v) => <UserAvatar key={v.id} user={v} size={22} className="ring-2 ring-card" />)}
                      </span>
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        {open && (
          <aside className="space-y-3 rounded-[28px] bg-card p-5 shadow-soft lg:sticky lg:top-24">
            <h2 className="text-base font-bold">提名一家</h2>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="搜适合聚餐的店" aria-label="搜索店铺" className="rounded-full pl-9" />
            </div>
            <ul className="space-y-1">
              {matches.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl p-1.5 hover:bg-muted">
                  <Cover place={p} rounded="rounded-xl" className="size-11 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    <span className="text-xs text-muted-foreground">{p.cuisine}{p.price != null && `，¥${p.price}`}{p.groupMax && `，坐 ${p.groupMax} 人`}</span>
                  </span>
                  <Button size="xs" variant="outline" disabled={busy === `c${p.id}`} onClick={() => act(`c${p.id}`, `/events/${id}/candidates`, { placeId: p.id })}>提名</Button>
                </li>
              ))}
              {!matches.length && <li className="text-sm text-muted-foreground">没有可提名的店。<Link href="/places/new" className="underline">加一家</Link>时勾上「聚餐」。</li>}
            </ul>
          </aside>
        )}
      </div>
    </div>
  )
}
