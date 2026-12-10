import { useState, type FormEvent } from 'react'
import { Link, useLocation, useSearch } from 'wouter'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Chip, Notice } from '@/components/bits'
import { ReviewFields, draftBody, emptyDraft } from '@/components/ReviewFields'
import { api, ApiError, useApi } from '@/lib/api'
import { KINDS, TAGS, type Kind } from '@/shared/vocab'

export default function NewPlace() {
  const [, navigate] = useLocation()
  const search = useSearch()
  const vocab = useApi<{ tags: string[]; cuisines: string[] }>('/vocab')
  const [f, setF] = useState({
    name: new URLSearchParams(search).get('name') ?? '', cuisine: '', area: '', distance: '', price: '', platform: '', groupMax: '', note: '',
  })
  const [kinds, setKinds] = useState<Kind[]>(['delivery'])
  const [tags, setTags] = useState<string[]>([])
  const [draft, setDraft] = useState(emptyDraft)
  const [error, setError] = useState<{ msg: string; id?: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { id } = await api<{ id: number }>('/places', {
        body: { ...f, kinds, tags, review: draft.verdict ? draftBody(draft) : undefined },
      })
      toast.success(`已加入「${f.name}」`)
      navigate(`/places/${id}`)
    } catch (err) {
      setError({ msg: (err as Error).message, id: err instanceof ApiError ? (err.data.id as number | undefined) : undefined })
    } finally {
      setBusy(false)
    }
  }

  const field = (k: keyof typeof f, label: string, placeholder: string, extra?: React.ComponentProps<typeof Input>) => (
    <div className="space-y-1.5">
      <Label htmlFor={`p-${k}`}>{label}</Label>
      <Input id={`p-${k}`} value={f[k]} onChange={set(k)} placeholder={placeholder} {...extra} />
    </div>
  )

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">加一家店</h1>
        <p className="text-sm text-muted-foreground">加你真吃过的。顺手写一句评价，它马上就能被推荐给别人。</p>
      </div>

      <section className="space-y-4 rounded-xl border bg-card p-4">
        {field('name', '店名', '比如：巴蜀酸菜鱼', { required: true, maxLength: 40, autoFocus: !f.name })}
        <div className="space-y-2">
          <Label id="kinds-label">适合怎么吃（可多选）</Label>
          <div className="flex gap-2" role="group" aria-labelledby="kinds-label">
            {(Object.keys(KINDS) as Kind[]).map((k) => <Chip key={k} pressed={kinds.includes(k)} onClick={() => setKinds(toggle(kinds, k))}>{KINDS[k]}</Chip>)}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="p-cuisine">菜系</Label>
            <Input id="p-cuisine" value={f.cuisine} onChange={set('cuisine')} placeholder="川菜、面食、轻食…" list="cuisines" />
            <datalist id="cuisines">{vocab.data?.cuisines.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          {field('price', '人均（元）', '35', { inputMode: 'numeric', className: 'num' })}
          {field('distance', '多远', '步行 5 分钟 / 送达约 30 分钟')}
          {field('area', '在哪', '园区东门 / 万象城 5F')}
          {field('platform', '在哪点', '美团、饿了么、到店')}
          {kinds.includes('group') && field('groupMax', '最多坐几个人', '12', { inputMode: 'numeric', className: 'num' })}
        </div>
        <div className="space-y-2">
          <Label id="tags-label">标签</Label>
          <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="tags-label">
            {TAGS.map((t) => <Chip key={t} pressed={tags.includes(t)} onClick={() => setTags(toggle(tags, t))} className="h-7 px-2.5 text-xs">{t}</Chip>)}
          </div>
        </div>
        {field('note', '备注', '包间要提前订、周五排队…', { maxLength: 200 })}
      </section>

      <section className="rounded-xl border bg-card p-4">
        <h2 className="mb-4 text-lg font-bold">你的评价（选填）</h2>
        <ReviewFields draft={draft} onChange={setDraft} idPrefix="np" />
      </section>

      {error && (
        <Notice tone="error">
          {error.msg}{error.id && <>，<Link href={`/places/${error.id}`} className="underline">去看看那家</Link></>}
        </Notice>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={busy || !f.name.trim() || !kinds.length}>{busy ? '加入中…' : '加入这家店'}</Button>
        <Button type="button" size="lg" variant="ghost" onClick={() => history.back()}>取消</Button>
      </div>
    </form>
  )
}
