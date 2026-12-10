import { useEffect, useRef, useState } from 'react'
import { Link } from 'wouter'
import { toast } from 'sonner'
import { ArrowLeft, Check, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { KindTags, Notice, Panel, UserAvatar, UserName, VerdictBadge, VerdictBar } from '@/components/bits'
import { ReviewFields, draftBody, emptyDraft } from '@/components/ReviewFields'
import { api, useApi } from '@/lib/api'
import { ago } from '@/lib/format'
import type { Place, Review, User } from '@/shared/types'

type Detail = { place: Place; reviews: Review[]; visitors: (User & { count: number; lastAt: number })[] }

export default function PlaceDetail({ id }: { id: number }) {
  const { data, error, reload } = useApi<Detail>(`/places/${id}`)
  const [draft, setDraft] = useState(emptyDraft)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (data && location.hash === '#review') formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [data])

  if (error) return <Notice tone="error">{error}</Notice>
  if (!data) return <p className="text-sm text-muted-foreground">加载中…</p>
  const { place: p, reviews, visitors } = data

  const visit = async () => {
    try {
      await api(`/places/${id}/visits`, { method: 'POST' })
      toast.success('已记一次「吃过」')
      void reload()
    } catch (e) { toast.error((e as Error).message) }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.verdict) { setFormError('先选一个评价：闭眼冲、还行或踩雷'); return }
    setSaving(true)
    setFormError(null)
    try {
      await api(`/places/${id}/reviews`, { body: draftBody(draft) })
      setDraft(emptyDraft())
      toast.success('评价已发布，谢谢你替大家试毒')
      void reload()
    } catch (err) { setFormError((err as Error).message) } finally { setSaving(false) }
  }

  return (
    <div className="space-y-6">
      <Link href="/places" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />店铺
      </Link>

      <header className="grid gap-6 md:grid-cols-[1fr_auto]">
        <div className="space-y-2">
          <KindTags kinds={p.kinds} />
          <h1 className="text-3xl font-black leading-tight">{p.name}</h1>
          <p className="text-sm text-muted-foreground">
            {[p.cuisine, p.area, p.distance, p.platform, p.groupMax ? `最多坐 ${p.groupMax} 人` : null].filter(Boolean).join('，')}
          </p>
          {p.tags.length > 0 && (
            <p className="flex flex-wrap gap-1">{p.tags.map((t) => <span key={t} className="rounded-sm border px-1.5 text-xs">{t}</span>)}</p>
          )}
          {p.note && <p className="text-sm">备注：{p.note}</p>}
        </div>
        <div className="flex items-start gap-6">
          <div className="text-right">
            <p className="num text-3xl font-bold">{p.price != null ? `¥${p.price}` : '—'}</p>
            <p className="text-xs text-muted-foreground">人均</p>
          </div>
          <div className="text-right">
            <p className="num text-3xl font-bold">{p.stats.visitors}</p>
            <p className="text-xs text-muted-foreground">位同事吃过</p>
          </div>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <Button onClick={visit}><Check data-icon="inline-start" aria-hidden />我也吃过</Button>
        <Link href={`/ask?q=${encodeURIComponent(`${p.name} 值得吃吗？点什么？`)}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card px-2.5 text-sm hover:bg-muted">
          <MessageCircle className="size-4" aria-hidden />问问饭搭子
        </Link>
        {p.mine.visits > 0 && <span className="self-center text-sm text-muted-foreground">你吃过 {p.mine.visits} 次，上次 {ago(p.mine.lastAt)}</span>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <h2 className="text-lg font-bold">同事怎么说（{reviews.length}）</h2>
          {!reviews.length && <Notice>还没有评价。吃过的话，在下面写第一条。</Notice>}
          <ul className="space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-center gap-2 text-sm">
                  <UserAvatar user={r.user} />
                  <div className="min-w-0 flex-1">
                    <UserName user={r.user} />
                    <p className="text-xs text-muted-foreground">{ago(r.createdAt)}{r.scene && `，${r.scene}`}{r.price != null && `，人均 ¥${r.price}`}</p>
                  </div>
                  <VerdictBadge verdict={r.verdict} />
                </div>
                {r.content && <p className="mt-2 text-sm leading-relaxed">{r.content}</p>}
                {r.dishes.length > 0 && (
                  <p className="mt-2 flex flex-wrap gap-1">
                    <span className="text-xs text-muted-foreground">{r.verdict === 'avoid' ? '别点' : '推荐'}</span>
                    {r.dishes.map((d) => <span key={d} className="rounded-sm bg-accent px-1.5 py-px text-xs text-accent-foreground">{d}</span>)}
                  </p>
                )}
              </li>
            ))}
          </ul>

          <form ref={formRef} id="review" onSubmit={submit} className="scroll-mt-20 rounded-xl border bg-card p-4">
            <h2 className="mb-4 text-lg font-bold">写评价</h2>
            <ReviewFields draft={draft} onChange={setDraft} />
            {formError && <Notice tone="error" className="mt-3">{formError}</Notice>}
            <Button type="submit" className="mt-4" disabled={saving}>{saving ? '发布中…' : '发布评价'}</Button>
          </form>
        </div>

        <aside className="space-y-4">
          <Panel title="口碑">
            <VerdictBar must={p.stats.must} ok={p.stats.ok} avoid={p.stats.avoid} />
            <p className="mt-2 text-xs text-muted-foreground">累计 <span className="num">{p.stats.visits}</span> 人次，本周 <span className="num">{p.stats.week}</span></p>
          </Panel>
          {p.topDishes.length > 0 && (
            <Panel title="大家推荐的菜">
              <ol className="space-y-1.5 text-sm">
                {p.topDishes.map((d) => (
                  <li key={d.name} className="flex justify-between"><span>{d.name}</span><span className="num text-muted-foreground">{d.count} 人推荐</span></li>
                ))}
              </ol>
            </Panel>
          )}
          {visitors.length > 0 && (
            <Panel title="谁吃过">
              <ul className="flex flex-wrap gap-2">
                {visitors.map((v) => (
                  <li key={v.id} className="flex items-center gap-1.5 rounded-full border bg-background py-0.5 pl-0.5 pr-2.5 text-xs">
                    <UserAvatar user={v} size={22} />
                    {v.name}
                    {v.count > 1 && <span className="num text-muted-foreground">×{v.count}</span>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  )
}
