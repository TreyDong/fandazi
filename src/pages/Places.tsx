import { useDeferredValue, useState } from 'react'
import { Link } from 'wouter'
import { LayoutGrid, Plus, Search } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Chip, KIND_ICON, Notice, PageTitle, Segmented, Skeleton } from '@/components/bits'
import { PlaceCard } from '@/components/cards'
import { useApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Place } from '@/shared/types'
import { KINDS, TAGS, type Kind } from '@/shared/vocab'

const SORTS = { trust: '口碑最好', hot: '本周最火', cheap: '最便宜', new: '新加入' }

export default function Places() {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<Kind | 'all'>('all')
  const [tag, setTag] = useState('')
  const [sort, setSort] = useState<keyof typeof SORTS>('trust')
  const dq = useDeferredValue(q)
  const qs = new URLSearchParams({ sort, ...(dq && { q: dq }), ...(kind !== 'all' && { kind }), ...(tag && { tag }) })
  const { data, error, loading } = useApi<{ places: Place[] }>(`/places?${qs}`)

  return (
    <div className="space-y-8">
      <PageTitle
        title="店铺"
        sub="每一家都是同事加的，每一条评价都是同事写的。"
        action={<Link href="/places/new" className={cn(buttonVariants({ size: 'lg' }))}><Plus data-icon="inline-start" aria-hidden />加一家店</Link>}
      />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜店名、菜名、口味" className="h-11 rounded-full pl-10 shadow-soft" aria-label="搜索店铺" />
          </div>
          <Segmented
            label="场景"
            value={kind}
            onChange={setKind}
            options={[{ value: 'all' as const, label: '全部', icon: LayoutGrid }, ...(Object.keys(KINDS) as Kind[]).map((k) => ({ value: k, label: KINDS[k], icon: KIND_ICON[k] }))]}
          />
          <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            <span className="sr-only">排序</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}
              className="h-11 rounded-full bg-card px-4 text-sm font-medium text-foreground shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-ring/15"
            >
              {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="口味标签">
          {TAGS.map((t) => (
            <Chip key={t} pressed={tag === t} onClick={() => setTag(tag === t ? '' : t)} className="h-8 shrink-0 px-3 text-[13px]">{t}</Chip>
          ))}
        </div>
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {data && !data.places.length && (
        <Notice>没找到符合条件的店。{q && <>要不要<Link href={`/places/new?name=${encodeURIComponent(q)}`} className="font-medium text-foreground underline">把「{q}」加进来</Link>？</>}</Notice>
      )}
      <div className={cn('grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4', loading && data && 'opacity-60 transition-opacity')}>
        {!data && loading && Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-[3/4] rounded-3xl" />)}
        {data?.places.map((p) => <PlaceCard key={p.id} place={p} />)}
      </div>
    </div>
  )
}
