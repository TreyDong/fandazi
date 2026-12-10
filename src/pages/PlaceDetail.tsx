import { useEffect, useRef, useState } from 'react'
import { Link } from 'wouter'
import { toast } from 'sonner'
import { ArrowLeft, Camera, Check, MessageCircle } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Cover, KindTags, Notice, Panel, Skeleton, UserAvatar, UserName, VerdictBadge, VerdictBar } from '@/components/bits'
import { ReviewFields, draftBody, emptyDraft } from '@/components/ReviewFields'
import { api, uploadCover, useApi } from '@/lib/api'
import { ago } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Place, Review, User } from '@/shared/types'

type Detail = { place: Place; reviews: Review[]; visitors: (User & { count: number; lastAt: number })[] }

export default function PlaceDetail({ id }: { id: number }) {
  const { data, error, reload } = useApi<Detail>(`/places/${id}`)
  const [draft, setDraft] = useState(emptyDraft)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (data && location.hash === '#review') formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [data])

  if (error) return <Notice tone="error">{error}</Notice>
  if (!data) return <div className="space-y-6"><Skeleton className="aspect-[21/9] rounded-[32px]" /><Skeleton className="h-40 rounded-3xl" /></div>
  const { place: p, reviews, visitors } = data

  const visit = async () => {
    try {
      await api(`/places/${id}/visits`, { method: 'POST' })
      toast.success('已记一次吃过')
      void reload()
    } catch (e) { toast.error((e as Error).message) }
  }

  const changeCover = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    try {
      await uploadCover(id, file)
      toast.success('封面已更新')
      void reload()
    } catch (e) { toast.error((e as Error).message) } finally { setUploading(false) }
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
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[32px] shadow-lift">
        <Cover place={p} rounded="rounded-none" className="aspect-[4/3] sm:aspect-[21/9]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/10" aria-hidden />
        <div className="absolute inset-x-4 top-4 flex justify-between md:inset-x-6 md:top-6">
          <Link href="/places" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/20 px-4 text-sm font-medium text-white backdrop-blur-md hover:bg-white/30">
            <ArrowLeft className="size-4" aria-hidden />店铺
          </Link>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/20 px-4 text-sm font-medium text-white backdrop-blur-md hover:bg-white/30 disabled:opacity-60"
          >
            <Camera className="size-4" aria-hidden />{uploading ? '上传中…' : p.cover ? '换封面' : '上传封面'}
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => changeCover(e.target.files?.[0])} />
        </div>
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-6 p-5 text-white md:p-8">
          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight md:text-5xl">{p.name}</h1>
            <p className="text-sm text-white/85 md:text-base">{[p.cuisine, p.area, p.distance, p.platform].filter(Boolean).join('，')}</p>
          </div>
          <div className="flex gap-8">
            <Stat value={p.price != null ? `¥${p.price}` : '—'} label="人均" />
            <Stat value={String(p.stats.visitors)} label="位同事吃过" />
            <Stat value={String(p.stats.must)} label="人闭眼冲" />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={visit}><Check data-icon="inline-start" aria-hidden />我也吃过</Button>
        <Link href={`/ask?q=${encodeURIComponent(`${p.name} 值得吃吗？点什么？`)}`} className={cn(buttonVariants({ size: 'lg', variant: 'outline' }), 'bg-card')}>
          <MessageCircle data-icon="inline-start" aria-hidden />问问饭搭子
        </Link>
        <KindTags kinds={p.kinds} />
        {p.tags.map((t) => <span key={t} className="rounded-full bg-card px-2.5 py-0.5 text-xs shadow-soft">{t}</span>)}
        {p.mine.visits > 0 && <span className="text-sm text-muted-foreground">你吃过 {p.mine.visits} 次，上次 {ago(p.mine.lastAt)}</span>}
      </div>
      {p.note && <Notice>{p.note}</Notice>}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <h2 className="text-2xl font-bold tracking-tight">同事怎么说 <span className="num text-muted-foreground">{reviews.length}</span></h2>
          {!reviews.length && <Notice>还没有评价。吃过的话，在下面写第一条。</Notice>}
          <ul className="space-y-4">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-3xl bg-card p-5 shadow-soft">
                <div className="flex items-center gap-3 text-sm">
                  <UserAvatar user={r.user} size={36} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <UserName user={r.user} />
                    <p className="mt-0.5 text-xs text-muted-foreground">{ago(r.createdAt)}{r.scene && `，${r.scene}`}{r.price != null && `，人均 ¥${r.price}`}</p>
                  </div>
                  <VerdictBadge verdict={r.verdict} />
                </div>
                {r.content && <p className="mt-3 text-[15px] leading-relaxed">{r.content}</p>}
                {r.dishes.length > 0 && (
                  <p className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">{r.verdict === 'avoid' ? '别点' : '推荐'}</span>
                    {r.dishes.map((d) => <span key={d} className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', r.verdict === 'avoid' ? 'bg-destructive/10 text-destructive' : 'bg-accent text-accent-foreground')}>{d}</span>)}
                  </p>
                )}
              </li>
            ))}
          </ul>

          <form ref={formRef} id="review" onSubmit={submit} className="scroll-mt-24 rounded-3xl bg-card p-6 shadow-soft">
            <h2 className="mb-5 text-xl font-bold">写评价</h2>
            <ReviewFields draft={draft} onChange={setDraft} />
            {formError && <Notice tone="error" className="mt-4">{formError}</Notice>}
            <Button type="submit" size="lg" className="mt-5" disabled={saving}>{saving ? '发布中…' : '发布评价'}</Button>
          </form>
        </div>

        <aside className="space-y-4">
          <Panel title="口碑">
            <VerdictBar must={p.stats.must} ok={p.stats.ok} avoid={p.stats.avoid} />
            <p className="mt-3 text-xs text-muted-foreground">累计 <span className="num">{p.stats.visits}</span> 人次，本周 <span className="num">{p.stats.week}</span></p>
          </Panel>
          {p.topDishes.length > 0 && (
            <Panel title="大家推荐的菜">
              <ol className="space-y-2.5">
                {p.topDishes.map((d, i) => (
                  <li key={d.name} className="flex items-center gap-3 text-sm">
                    <span className={cn('num grid size-6 place-items-center rounded-full text-xs font-bold', i === 0 ? 'bg-brand text-brand-foreground' : 'bg-muted')}>{i + 1}</span>
                    <span className="flex-1 font-medium">{d.name}</span>
                    <span className="num text-xs text-muted-foreground">{d.count} 人推荐</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
          {visitors.length > 0 && (
            <Panel title="谁吃过">
              <ul className="flex flex-wrap gap-2">
                {visitors.map((v) => (
                  <li key={v.id} className="flex items-center gap-1.5 rounded-full bg-muted py-1 pl-1 pr-3 text-xs font-medium">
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

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="num text-2xl font-extrabold md:text-3xl">{value}</p>
      <p className="text-xs text-white/75">{label}</p>
    </div>
  )
}
