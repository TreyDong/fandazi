import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'wouter'
import { CalendarDays, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Notice, UserAvatar } from '@/components/bits'
import { api, useApi } from '@/lib/api'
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
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">饭局</h1>
          <p className="text-sm text-muted-foreground">组里聚餐、请客、下班小聚：发起一个饭局，大家提名、投票，发起人拍板。</p>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        {data && !data.events.length && <Notice>还没有饭局。在右边发起第一个。</Notice>}
        <ul className="space-y-3">
          {data?.events.map((e) => {
            const top = e.candidates[0]
            const final = e.candidates.find((c) => c.place.id === e.finalPlaceId)
            return (
              <li key={e.id}>
                <Link href={`/events/${e.id}`} className="block rounded-xl border bg-card p-4 transition-colors hover:border-foreground/30">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold">{e.title}</h2>
                      <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                        {e.date && <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden />{e.date}</span>}
                        {e.headcount && <span className="inline-flex items-center gap-1"><Users className="size-3.5" aria-hidden />{e.headcount} 人</span>}
                        {e.budget && <span>人均 ¥{e.budget}</span>}
                      </p>
                    </div>
                    <span className={e.status === 'closed' ? 'rounded-md bg-success/10 px-2 py-0.5 text-xs text-success' : 'rounded-md bg-accent px-2 py-0.5 text-xs text-accent-foreground'}>
                      {e.status === 'closed' ? '已拍板' : '投票中'}
                    </span>
                  </div>
                  <p className="mt-3 text-sm">
                    {final ? <>定了：<strong>{final.place.name}</strong></>
                      : top ? <>领先：<strong>{top.place.name}</strong>（{top.voters.length} 票），共 {e.candidates.length} 家候选</>
                      : <span className="text-muted-foreground">还没有候选</span>}
                  </p>
                  <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                    <UserAvatar user={e.owner} size={20} />{e.owner.name} 发起，{e.voterCount} 人投过票
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>

      <form onSubmit={create} className="receipt h-fit space-y-4 px-5">
        <h2 className="font-bold">发起饭局</h2>
        <div className="space-y-1.5">
          <Label htmlFor="e-title">叫什么</Label>
          <Input id="e-title" value={f.title} onChange={set('title')} placeholder="设计组年终饭" required maxLength={40} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="e-date">什么时候</Label>
          <Input id="e-date" value={f.date} onChange={set('date')} placeholder="下周五晚上" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="e-hc">几个人</Label>
            <Input id="e-hc" value={f.headcount} onChange={set('headcount')} inputMode="numeric" placeholder="10" className="num" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="e-budget">人均预算</Label>
            <Input id="e-budget" value={f.budget} onChange={set('budget')} inputMode="numeric" placeholder="120" className="num" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="e-notes">要注意什么</Label>
          <Input id="e-notes" value={f.notes} onChange={set('notes')} placeholder="有人不吃辣，要包间" />
        </div>
        {formError && <Notice tone="error">{formError}</Notice>}
        <Button type="submit" className="w-full" disabled={busy || !f.title.trim()}>{busy ? '发起中…' : '发起饭局'}</Button>
      </form>
    </div>
  )
}
