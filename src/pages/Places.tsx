import { useDeferredValue, useState } from 'react'
import { Link } from 'wouter'
import { Plus, Search } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Chip, Notice } from '@/components/bits'
import { PlaceCard } from '@/components/cards'
import { useApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Place } from '@/shared/types'
import { KINDS, TAGS, type Kind } from '@/shared/vocab'

const SORTS = { trust: '口碑', hot: '本周热度', cheap: '便宜', new: '新加入' }

export default function Places() {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<Kind | ''>('')
  const [tag, setTag] = useState('')
  const [sort, setSort] = useState<keyof typeof SORTS>('trust')
  const dq = useDeferredValue(q)
  const qs = new URLSearchParams({ sort, ...(dq && { q: dq }), ...(kind && { kind }), ...(tag && { tag }) })
  const { data, error, loading } = useApi<{ places: Place[] }>(`/places?${qs}`)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">店铺</h1>
          <p className="text-sm text-muted-foreground">每家都是同事加的，评价也都是同事写的。</p>
        </div>
        <Link href="/places/new" className={cn(buttonVariants())}><Plus data-icon="inline-start" aria-hidden />加一家店</Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜店名、菜名、口味" className="pl-8" aria-label="搜索店铺" />
        </div>
        <div className="flex gap-1" role="group" aria-label="场景">
          <Chip pressed={kind === ''} onClick={() => setKind('')}>全部</Chip>
          {(Object.keys(KINDS) as Kind[]).map((k) => <Chip key={k} pressed={kind === k} onClick={() => setKind(kind === k ? '' : k)}>{KINDS[k]}</Chip>)}
        </div>
        <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
          排序
          <select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} className="h-8 rounded-md border bg-card px-2 text-sm text-foreground">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="口味标签">
        {TAGS.map((t) => (
          <Chip key={t} pressed={tag === t} onClick={() => setTag(tag === t ? '' : t)} className="h-7 px-2.5 text-xs">{t}</Chip>
        ))}
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {data && !data.places.length && (
        <Notice>没找到符合条件的店。{q && <>要不要<Link href={`/places/new?name=${encodeURIComponent(q)}`} className="underline">把「{q}」加进来</Link>？</>}</Notice>
      )}
      <div className={cn('grid gap-3 sm:grid-cols-2 lg:grid-cols-3', loading && 'opacity-60')}>
        {data?.places.map((p) => <PlaceCard key={p.id} place={p} />)}
      </div>
    </div>
  )
}
