import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'wouter'
import { CalendarDays, Users, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Cover, Notice, PageTitle, Skeleton, UserAvatar } from '@/components/bits'
import { api, useApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { DinnerEvent } from '@/shared/types'

export default function Events() {
  const [, navigate] = useLocation()
  const { data, error } = useApi<{ events: DinnerEvent[] }>('/events')
  const [f, setF] = useState({ title: '', date: '', headcount: '', budget: '', notes: '' })
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  const create = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const { id } = await api<{ id: number }>('/events', { body: f })
      navigate(`/events/${id}`)
    } catch (err) { setFormError((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="space-y-8">
      <PageTitle title="饭局" sub="部门聚餐、请客、下班小聚。发起一个饭局，大家提名、投票，发起人拍板。" />
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          {error && <Notice tone="error">{error}</Notice>}
          {!data && !error && Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="h-44 rounded-3xl" />)}
          {data && !data.events.length && <Notice>还没有饭局。在右边发起第一个。</Notice>}
          {data?.events.map((e) => {
            const top = e.candidates[0]
            const final = e.candidates.find((c) => c.place.id === e.finalPlaceId)
            const covers = (final ? [final] : e.candidates).slice(0, 3)
            return (
              <Link key={e.id} href={`/events/${e.id}`} className="group flex flex-col overflow-hidden rounded-3xl bg-card shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lift sm:flex-row">
                <div className="grid h-40 shrink-0 grid-cols-3 gap-0.5 sm:h-auto sm:w-64">
                  {covers.length ? covers.map((c, i) => (
                    <Cover key={c.place.id} place={c.place} rounded="rounded-none" className={cn('h-full', covers.length === 1 && 'col-span-3', covers.length === 2 && i === 0 && 'col-span-2')} />
                  )) : <div className="col-span-3 bg-muted" />}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-bold">{e.title}</h2>
                    <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold', e.status === 'closed' ? 'bg-success/10 text-success' : 'bg-brand text-brand-foreground')}>
                      {e.status === 'closed' ? '已拍板' : '投票中'}
                    </span>
                  </div>
                  <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {e.date && <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden />{e.date}</span>}
                    {e.headcount && <span className="inline-flex items-center gap-1.5"><Users className="size-4" aria-hidden />{e.headcount} 人</span>}
                    {e.budget && <span className="inline-flex items-center gap-1.5"><Wallet className="size-4" aria-hidden />人均 ¥{e.budget}</span>}
                  </p>
                  <p className="text-sm">
                    {final ? <>定了，去 <b>{final.place.name}</b></>
                      : top ? <>领先的是 <b>{top.place.name}</b>（{top.voters.length} 票），共 {e.candidates.length} 家候选</>
                      : <span className="text-muted-foreground">还没有候选</span>}
                  </p>
                  <div className="mt-auto flex items-center gap-2 text-xs text-muted-foreground">
                    <UserAvatar user={e.owner} size={22} />{e.owner.name} 发起，{e.voterCount} 人投过票
                  </div>
                </div>
              </Link>
            )
          })}
        </div>

        <form onSubmit={create} className="space-y-4 rounded-[28px] bg-card p-6 shadow-soft lg:sticky lg:top-24">
          <h2 className="text-xl font-bold">发起饭局</h2>
          <div className="space-y-2">
            <Label htmlFor="e-title">叫什么</Label>
            <Input id="e-title" value={f.title} onChange={set('title')} placeholder="设计组年终饭" required maxLength={40} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="e-date">什么时候</Label>
            <Input id="e-date" value={f.date} onChange={set('date')} placeholder="下周五晚上" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="e-hc">几个人</Label>
              <Input id="e-hc" value={f.headcount} onChange={set('headcount')} inputMode="numeric" placeholder="10" className="num" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="e-budget">人均预算</Label>
              <Input id="e-budget" value={f.budget} onChange={set('budget')} inputMode="numeric" placeholder="120" className="num" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="e-notes">要注意什么</Label>
            <Input id="e-notes" value={f.notes} onChange={set('notes')} placeholder="有人不吃辣，要包间" />
          </div>
          {formError && <Notice tone="error">{formError}</Notice>}
          <Button type="submit" size="lg" className="w-full" disabled={busy || !f.title.trim()}>{busy ? '发起中…' : '发起饭局'}</Button>
        </form>
      </div>
    </div>
  )
}
