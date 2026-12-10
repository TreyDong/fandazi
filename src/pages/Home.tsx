import { useState } from 'react'
import { Link, useLocation } from 'wouter'
import { toast } from 'sonner'
import { Dices, Sparkles, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'
import { Chip, Notice, Panel, UserAvatar, UserName } from '@/components/bits'
import { FeedCard } from '@/components/cards'
import { Receipt } from '@/components/Receipt'
import { Wheel } from '@/components/Wheel'
import { api, useApi } from '@/lib/api'
import { useSession } from '@/lib/session'
import type { FeedItem, Pick_, PickResult, Place, Twin } from '@/shared/types'
import { KINDS, MOODS, type Kind } from '@/shared/vocab'

type Boards = { hot: Place[]; avoid: Place[]; counts: { places: number; reviews: number; people: number }; mine: number; twins: Twin[] }

export default function Home() {
  const { config } = useSession()
  const [, navigate] = useLocation()
  const [kind, setKind] = useState<Kind>('delivery')
  const [moods, setMoods] = useState<string[]>([])
  const [budget, setBudget] = useState(40)
  const [headcount, setHeadcount] = useState(8)
  const [note, setNote] = useState('')
  const [result, setResult] = useState<PickResult | null>(null)
  const [seen, setSeen] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [wheel, setWheel] = useState<Place[] | null>(null)
  const boards = useApi<Boards>('/boards')
  const feed = useApi<{ feed: FeedItem[] }>('/feed?limit=20')

  const body = (exclude: number[]) => ({ kind, moods, budget, headcount: kind === 'group' ? headcount : undefined, note, excludeIds: exclude })

  const pick = async (again = false) => {
    setBusy(true)
    setError(null)
    const exclude = again ? seen : []
    try {
      const r = await api<PickResult>('/pick', { body: body(exclude) })
      if (again && !r.picks.length) { toast('能推荐的都推荐过了，从头再来一轮'); setSeen([]); return }
      setResult(r)
      setSeen([...exclude, ...r.picks.map((p: Pick_) => p.place.id)])
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const openWheel = async () => {
    try {
      const { places } = await api<{ places: Place[] }>(`/places?kind=${kind}`)
      const wanted = new Set(MOODS.filter((m) => moods.includes(m.id)).flatMap((m) => m.tags ?? []))
      const pool = places
        .filter((p) => !p.price || p.price <= budget * 1.15)
        .filter((p) => !wanted.size || p.tags.some((t) => wanted.has(t)))
        .filter((p) => p.stats.avoid <= p.stats.must)
        .slice(0, 8)
      if (pool.length < 2) { toast('符合条件的店不到两家，转不起来。放宽一下条件吧'); return }
      setWheel(pool)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const choose = async (placeId: number) => {
    try {
      await api(`/places/${placeId}/visits`, { method: 'POST' })
      toast.success('记上了，吃完回来说说好不好吃', { action: { label: '去写评价', onClick: () => navigate(`/places/${placeId}#review`) } })
      void boards.reload()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const toggleMood = (id: string) => setMoods((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]))
  const c = boards.data?.counts

  return (
    <div className="space-y-10">
      <section className="grid items-start gap-8 md:grid-cols-2">
        <div className="space-y-5">
          <div>
            <h1 className="text-4xl font-black leading-tight md:text-5xl">今天吃什么？</h1>
            <p className="mt-2 text-muted-foreground">
              {c ? `${c.people} 位同事替你试过 ${c.places} 家店，留下 ${c.reviews} 条真话。` : '同事真吃过的，才算数。'}
            </p>
          </div>

          <div className="space-y-2">
            <Label id="kind-label">怎么吃</Label>
            <div className="inline-flex rounded-lg border bg-card p-1" role="group" aria-labelledby="kind-label">
              {(Object.keys(KINDS) as Kind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => { setKind(k); if (k === 'group' && budget < 80) setBudget(120); if (k !== 'group' && budget > 80) setBudget(40) }}
                  className="rounded-md px-4 py-1.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/40 aria-pressed:bg-foreground aria-pressed:text-background"
                >
                  {KINDS[k]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label id="mood-label">现在的状态（可多选）</Label>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="mood-label">
              {MOODS.map((m) => <Chip key={m.id} pressed={moods.includes(m.id)} onClick={() => toggleMood(m.id)}>{m.label}</Chip>)}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-3">
              <Label>人均不超过 <span className="num">¥{budget}</span></Label>
              <Slider value={budget} min={15} max={300} step={5} onValueChange={(v) => setBudget(Array.isArray(v) ? v[0] : v)} aria-label="人均预算" />
            </div>
            {kind === 'group' && (
              <div className="space-y-3">
                <Label><span className="num">{headcount}</span> 个人</Label>
                <Slider value={headcount} min={2} max={30} step={1} onValueChange={(v) => setHeadcount(Array.isArray(v) ? v[0] : v)} aria-label="人数" />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="note">还有什么讲究（选填）</Label>
            <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="比如：不要香菜，想喝点汤，有人不吃辣" maxLength={200} />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="lg" onClick={() => pick(false)} disabled={busy}>
              <Sparkles data-icon="inline-start" aria-hidden />
              {busy ? '正在出票…' : '帮我挑'}
            </Button>
            <Button size="lg" variant="outline" onClick={openWheel}>
              <Dices data-icon="inline-start" aria-hidden />
              交给转盘
            </Button>
          </div>
          {!config.ai.enabled && (
            <p className="text-xs text-muted-foreground">AI 还没接入，现在按同事口碑规则推荐。管理员配好模型后，小票由 AI 来写。</p>
          )}
          {error && <Notice tone="error">{error}</Notice>}
        </div>

        <div className="md:pt-4">
          {result ? (
            <Receipt key={result.picks.map((p) => p.place.id).join()} result={result} model={config.ai.model} busy={busy} onAgain={() => pick(true)} onChoose={choose} />
          ) : (
            <div className="receipt mx-auto max-w-md px-5 text-center text-sm text-muted-foreground opacity-80">
              <p className="font-bold text-foreground">饭搭子小票</p>
              <div className="receipt-rule my-3" />
              <p className="py-10">选好怎么吃和现在的状态，<br />点「帮我挑」出一张小票。</p>
              <div className="receipt-rule my-3" />
              <p className="text-xs">每一家都有同事真吃过</p>
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-bold">同事们最近在吃</h2>
            <Link href="/places" className="text-sm text-muted-foreground underline-offset-4 hover:underline">看全部店铺</Link>
          </div>
          {feed.error && <Notice tone="error">{feed.error}</Notice>}
          {feed.data && !feed.data.feed.length && (
            <Notice>还没有人留下评价。<Link href="/places/new" className="underline">加一家你常吃的店</Link>，做第一个。</Notice>
          )}
          <div className="columns-1 gap-3 sm:columns-2">
            {feed.data?.feed.map((f) => <FeedCard key={f.id} item={f} />)}
          </div>
        </div>

        <aside className="space-y-4">
          <Panel title="你的口味搭子">
            {boards.data?.twins.length ? (
              <ul className="space-y-3">
                {boards.data.twins.map((t) => (
                  <li key={t.user.id} className="text-sm">
                    <div className="flex items-center gap-2">
                      <UserAvatar user={t.user} />
                      <UserName user={t.user} />
                      <span className="num ml-auto text-xs text-muted-foreground">{Math.round(t.similarity * 100)}% 合拍</span>
                    </div>
                    {t.suggestions.length > 0 && (
                      <p className="mt-1 pl-9 text-xs text-muted-foreground">
                        ta 闭眼冲、你还没吃：{t.suggestions.map((s, i) => (
                          <span key={s.id}>{i > 0 && '、'}<Link href={`/places/${s.id}`} className="text-foreground underline underline-offset-2">{s.name}</Link></span>
                        ))}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                你已经记了 <span className="num">{boards.data?.mine ?? 0}</span> 次。评价过两三家店之后，这里会找出跟你口味最像的同事。
              </p>
            )}
          </Panel>

          <Panel title="本周热吃榜">
            {boards.data?.hot.length ? (
              <ol className="space-y-2">
                {boards.data.hot.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 text-sm">
                    <span className={`num w-4 text-right ${i < 3 ? 'font-bold text-primary' : 'text-muted-foreground'}`}>{i + 1}</span>
                    <Link href={`/places/${p.id}`} className="min-w-0 flex-1 truncate underline-offset-4 hover:underline">{p.name}</Link>
                    <span className="num text-xs text-muted-foreground">{p.stats.week} 人次</span>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-muted-foreground">这周还没人打卡。</p>}
          </Panel>

          {!!boards.data?.avoid.length && (
            <Panel title={<span className="inline-flex items-center gap-1.5 text-destructive"><TriangleAlert className="size-4" aria-hidden />踩雷预警</span>}>
              <ul className="space-y-2 text-sm">
                {boards.data.avoid.map((p) => (
                  <li key={p.id}>
                    <Link href={`/places/${p.id}`} className="font-medium underline-offset-4 hover:underline">{p.name}</Link>
                    <span className="ml-2 text-xs text-destructive">{p.stats.avoid} 人踩雷</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </section>

      <Dialog open={!!wheel} onOpenChange={(o) => !o && setWheel(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>命运转盘</DialogTitle></DialogHeader>
          {wheel && <Wheel places={wheel} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
