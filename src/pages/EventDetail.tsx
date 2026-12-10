import { useMemo, useState } from 'react'
import { Link } from 'wouter'
import { toast } from 'sonner'
import { ArrowLeft, Crown, Link2, MessageCircle, Sparkles, ThumbsUp } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Notice, UserAvatar, VerdictBar } from '@/components/bits'
import { api, useApi } from '@/lib/api'
import { useSession } from '@/lib/session'
import { cn } from '@/lib/utils'
import type { DinnerEvent, Place } from '@/shared/types'

export default function EventDetail({ id }: { id: number }) {
  const { user, config } = useSession()
  const { data, error, setData } = useApi<{ event: DinnerEvent }>(`/events/${id}`)
  const places = useApi<{ places: Place[] }>('/places?kind=group')
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const e = data?.event
  const candidateIds = useMemo(() => new Set(e?.candidates.map((c) => c.place.id)), [e])
  const matches = (places.data?.places ?? []).filter((p) => !candidateIds.has(p.id) && (!q || p.name.includes(q) || p.cuisine?.includes(q))).slice(0, 6)

  if (error) return <Notice tone="error">{error}</Notice>
  if (!e) return <p className="text-sm text-muted-foreground">加载中…</p>
  const open = e.status === 'open'
  const isOwner = e.owner.id === user.id
  const maxVotes = Math.max(1, ...e.candidates.map((c) => c.voters.length))

  const act = async (key: string, path: string, body: unknown, ok?: (r: { event: DinnerEvent; source?: string; aiError?: string }) => void) => {
    setBusy(key)
    try {
      const r = await api<{ event: DinnerEvent; source?: string; aiError?: string }>(path, { body })
      setData({ event: r.event })
      ok?.(r)
    } catch (err) { toast.error((err as Error).message) } finally { setBusy(null) }
  }

  const share = async () => {
    await navigator.clipboard.writeText(location.href).then(() => toast.success('链接已复制，发到群里让大家来投票'), () => toast.error('复制失败，手动复制地址栏吧'))
  }

  return (
    <div className="space-y-6">
      <Link href="/events" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden />饭局</Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">{e.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {[e.date, e.headcount && `${e.headcount} 人`, e.budget && `人均 ¥${e.budget}`, `${e.owner.name} 发起`].filter(Boolean).join('，')}
          </p>
          {e.notes && <p className="mt-1 text-sm">注意：{e.notes}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={share}><Link2 data-icon="inline-start" aria-hidden />复制投票链接</Button>
          <Link href={`/ask?event=${e.id}&q=${encodeURIComponent('这个饭局去哪家最合适？')}`} className={cn(buttonVariants({ variant: 'outline' }))}>
            <MessageCircle data-icon="inline-start" aria-hidden />问饭搭子
          </Link>
        </div>
      </header>

      {!open && (
        <Notice>已拍板：<strong className="text-foreground">{e.candidates.find((c) => c.place.id === e.finalPlaceId)?.place.name ?? '—'}</strong>。到时候见。</Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">候选（{e.candidates.length}），{e.voterCount} 人投过票</h2>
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
              return (
                <li key={c.place.id} className={cn('relative overflow-hidden rounded-xl border bg-card p-4', final && 'border-success')}>
                  <span className="absolute inset-y-0 left-0 bg-accent/60 transition-[width] duration-500" style={{ width: `${(c.voters.length / maxVotes) * 100}%` }} aria-hidden />
                  <div className="relative flex flex-wrap items-start gap-4">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        {final && <Crown className="size-4 text-success" aria-label="已选定" />}
                        <Link href={`/places/${c.place.id}`} className="font-semibold underline-offset-4 hover:underline">{c.place.name}</Link>
                        <span className="num text-sm text-muted-foreground">{c.place.price != null && `¥${c.place.price}`}{c.place.groupMax && `，坐 ${c.place.groupMax} 人`}</span>
                      </div>
                      {c.reason && <p className="text-sm">{c.reason}</p>}
                      <div className="max-w-64"><VerdictBar {...c.place.stats} /></div>
                      <p className="text-xs text-muted-foreground">{c.addedBy.name} 提名</p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <div className="flex -space-x-1.5">
                        {c.voters.slice(0, 8).map((v) => <UserAvatar key={v.id} user={v} size={24} className="ring-2 ring-card" />)}
                      </div>
                      {open && (
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            variant={voted ? 'default' : 'outline'}
                            aria-pressed={voted}
                            disabled={busy === `v${c.place.id}`}
                            onClick={() => act(`v${c.place.id}`, `/events/${id}/votes`, { placeId: c.place.id })}
                          >
                            <ThumbsUp data-icon="inline-start" aria-hidden />
                            {voted ? '已投' : '投它'} <span className="num">{c.voters.length}</span>
                          </Button>
                          {isOwner && (
                            <Button size="sm" variant="ghost" onClick={() => act('close', `/events/${id}/close`, { placeId: c.place.id }, () => toast.success(`定了，就去${c.place.name}`))}>
                              就定这家
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        {open && (
          <aside className="h-fit space-y-3 rounded-xl border bg-card p-4">
            <h2 className="text-sm font-semibold">提名一家</h2>
            <Input value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="搜适合聚餐的店" aria-label="搜索店铺" />
            <ul className="space-y-1">
              {matches.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 rounded-md px-1 py-1 text-sm hover:bg-muted">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.name}</span>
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
