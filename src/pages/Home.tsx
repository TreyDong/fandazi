import { useRef, useState } from 'react'
import { Link } from 'wouter'
import { toast } from 'sonner'
import { ArrowRight, Dices, Sparkles, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Input } from '@/components/ui/input'
import { Chip, Cover, KIND_ICON, MOOD_ICON, Notice, Panel, Segmented, UserAvatar } from '@/components/bits'
import { FeedCard, MiniPlaceCard } from '@/components/cards'
import { PickDeck } from '@/components/PickDeck'
import { Wheel } from '@/components/Wheel'
import { api, useApi } from '@/lib/api'
import { useSession } from '@/lib/session'
import type { FeedItem, PickResult, Place, Twin, User } from '@/shared/types'
import { KINDS, MOODS, type Kind } from '@/shared/vocab'

type Boards = { hot: Place[]; avoid: Place[]; counts: { places: number; reviews: number; people: number }; mine: number; twins: Twin[] }

export default function Home() {
  const { config } = useSession()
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
  const feed = useApi<{ feed: FeedItem[] }>('/feed?limit=12')
  const deckRef = useRef<HTMLDivElement>(null)

  const pick = async (more = false) => {
    setBusy(true)
    setError(null)
    const exclude = more ? seen : []
    try {
      const r = await api<PickResult>('/pick', { body: { kind, moods, budget, headcount: kind === 'group' ? headcount : undefined, note, excludeIds: exclude } })
      if (more && !r.picks.length) {
        toast('符合条件的都给你看过了，从头再发一轮')
        const again = await api<PickResult>('/pick', { body: { kind, moods, budget, headcount: kind === 'group' ? headcount : undefined, note } })
        setResult(again)
        setSeen(again.picks.map((p) => p.place.id))
        return
      }
      setResult(r)
      setSeen([...exclude, ...r.picks.map((p) => p.place.id)])
      // 窄屏时卡片在表单下面，发牌后滚过去
      if (!more && window.innerWidth < 1024) deckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
      if (pool.length < 2) { toast('符合条件的店不到两家，转不起来，放宽一下条件吧'); return }
      setWheel(pool)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const choose = async (placeId: number) => {
    try {
      await api(`/places/${placeId}/visits`, { method: 'POST' })
      void boards.reload()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const changeKind = (k: Kind) => {
    setKind(k)
    if (k === 'group' && budget < 80) setBudget(120)
    if (k !== 'group' && budget > 80) setBudget(40)
  }
  const toggleMood = (id: string) => setMoods((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]))
  const c = boards.data?.counts
  const faces = uniqueUsers(feed.data?.feed ?? []).slice(0, 5)

  return (
    <div className="space-y-16">
      <div className="glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[720px]" aria-hidden />
      <section>
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_420px] xl:gap-16">
          <div className="space-y-7">
            <div className="space-y-4">
              {c && (
                <div className="inline-flex items-center gap-2.5 rounded-full bg-card py-1 pl-1 pr-3.5 text-sm shadow-soft">
                  <span className="flex -space-x-2">
                    {faces.map((u) => <UserAvatar key={u.id} user={u} size={26} className="ring-2 ring-card" />)}
                  </span>
                  <span><b className="num">{c.people}</b> 位同事写了 <b className="num">{c.reviews}</b> 条真实评价</span>
                </div>
              )}
              <h1 className="text-5xl font-extrabold leading-[1.1] tracking-tight md:text-6xl">今天吃什么？</h1>
              <p className="max-w-[34ch] text-lg text-muted-foreground">只推荐同事真吃过的店。说说你现在的状态，剩下的交给饭搭子。</p>
            </div>

            <div className="space-y-6 rounded-[28px] bg-card p-6 shadow-soft md:p-7">
              <Segmented
                label="怎么吃"
                value={kind}
                onChange={changeKind}
                options={(Object.keys(KINDS) as Kind[]).map((k) => ({ value: k, label: KINDS[k], icon: KIND_ICON[k] }))}
              />
              <div className="space-y-3">
                <Label id="mood-label" className="text-muted-foreground">现在的状态</Label>
                <div className="flex flex-wrap gap-2" role="group" aria-labelledby="mood-label">
                  {MOODS.map((m) => {
                    const Icon = MOOD_ICON[m.id]
                    return <Chip key={m.id} pressed={moods.includes(m.id)} onClick={() => toggleMood(m.id)}><Icon aria-hidden />{m.label}</Chip>
                  })}
                </div>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <div className="space-y-4">
                  <Label className="flex justify-between text-muted-foreground">人均预算<span className="num font-semibold text-foreground">¥{budget}</span></Label>
                  <Slider value={budget} min={15} max={300} step={5} onValueChange={(v) => setBudget(Array.isArray(v) ? v[0] : v)} aria-label="人均预算" />
                </div>
                {kind === 'group' ? (
                  <div className="space-y-4">
                    <Label className="flex justify-between text-muted-foreground">人数<span className="num font-semibold text-foreground">{headcount} 人</span></Label>
                    <Slider value={headcount} min={2} max={30} step={1} onValueChange={(v) => setHeadcount(Array.isArray(v) ? v[0] : v)} aria-label="人数" />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="note" className="text-muted-foreground">还有什么讲究</Label>
                    <Input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="不要香菜，想喝汤" maxLength={200} />
                  </div>
                )}
              </div>
              {kind === 'group' && (
                <div className="space-y-2">
                  <Label htmlFor="note" className="text-muted-foreground">还有什么讲究</Label>
                  <Input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="有人不吃辣，要包间" maxLength={200} />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" onClick={() => pick(false)} disabled={busy}>
                  <Sparkles data-icon="inline-start" aria-hidden />{busy ? '正在挑…' : '帮我挑'}
                </Button>
                <Button size="lg" variant="outline" onClick={openWheel}>
                  <Dices data-icon="inline-start" aria-hidden />交给转盘
                </Button>
                {!config.ai.enabled && <span className="text-xs text-muted-foreground">AI 未接入，现在按同事口碑推荐</span>}
              </div>
              {error && <Notice tone="error">{error}</Notice>}
            </div>
          </div>

          <div ref={deckRef} className="scroll-mt-20">
          <PickDeck
            result={result}
            busy={busy}
            model={config.ai.model}
            teaser={boards.data?.hot ?? []}
            onMore={() => pick(true)}
            onChoose={choose}
          />
          </div>
        </div>
      </section>

      {!!boards.data?.hot.length && (
        <section className="space-y-5">
          <SectionHead title="这周大家都在吃" href="/places" link="全部店铺" />
          <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
            {boards.data.hot.map((p, i) => <MiniPlaceCard key={p.id} place={p} badge={i < 3 ? `TOP ${i + 1}` : undefined} />)}
          </div>
        </section>
      )}

      <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <SectionHead title="同事们刚吃完" />
          {feed.error && <Notice tone="error">{feed.error}</Notice>}
          {feed.data && !feed.data.feed.length && (
            <Notice>还没有人写评价。<Link href="/places/new" className="font-medium text-foreground underline">加一家你常吃的店</Link>，当第一个。</Notice>
          )}
          <div className="columns-1 gap-4 md:columns-2">
            {feed.data?.feed.map((f) => <FeedCard key={f.id} item={f} />)}
          </div>
        </div>

        <aside className="space-y-4">
          <section className="rounded-3xl bg-brand p-5 text-brand-foreground">
            <h2 className="text-base font-bold">你的口味搭子</h2>
            {boards.data?.twins.length ? (
              <ul className="mt-4 space-y-4">
                {boards.data.twins.map((t) => (
                  <li key={t.user.id} className="text-sm">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar user={t.user} size={34} className="ring-2 ring-white/70" />
                      <span className="font-semibold">{t.user.name}<span className="ml-1.5 font-normal opacity-70">{t.user.dept}</span></span>
                      <span className="num ml-auto rounded-full bg-black/10 px-2 py-0.5 text-xs font-semibold">{Math.round(t.similarity * 100)}% 合拍</span>
                    </div>
                    {t.suggestions.length > 0 && (
                      <p className="mt-2 pl-11 text-xs opacity-80">
                        ta 闭眼冲、你还没吃：{t.suggestions.map((s, i) => (
                          <span key={s.id}>{i > 0 && '、'}<Link href={`/places/${s.id}`} className="font-semibold underline underline-offset-2">{s.name}</Link></span>
                        ))}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm opacity-80">
                你记过 <b className="num">{boards.data?.mine ?? 0}</b> 次。评价两三家店之后，这里会找出和你口味最像的同事，看看 ta 爱吃什么。
              </p>
            )}
          </section>

          {!!boards.data?.avoid.length && (
            <Panel title={<span className="inline-flex items-center gap-1.5"><TriangleAlert className="size-4 text-destructive" aria-hidden />踩雷预警</span>}>
              <ul className="space-y-3">
                {boards.data.avoid.map((p) => (
                  <li key={p.id}>
                    <Link href={`/places/${p.id}`} className="flex items-center gap-3 rounded-2xl text-sm hover:opacity-80">
                      <Cover place={p} rounded="rounded-xl" className="size-11 shrink-0 grayscale" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{p.name}</span>
                        <span className="text-xs text-destructive">{p.stats.avoid} 人踩雷</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </section>

      <Dialog open={!!wheel} onOpenChange={(o) => !o && setWheel(null)}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader><DialogTitle>命运转盘</DialogTitle></DialogHeader>
          {wheel && <Wheel places={wheel} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SectionHead({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          {link}<ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  )
}

function uniqueUsers(feed: FeedItem[]): User[] {
  const m = new Map<string, User>()
  for (const f of feed) m.set(f.user.id, f.user)
  return [...m.values()]
}
