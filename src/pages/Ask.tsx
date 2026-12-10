import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearch } from 'wouter'
import { ArrowUp, Eraser, Square, Utensils } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Cover, Notice } from '@/components/bits'
import { sse, useApi } from '@/lib/api'
import { useSession } from '@/lib/session'
import type { DinnerEvent, Place } from '@/shared/types'

type Msg = { role: 'user' | 'assistant'; content: string; state?: 'streaming' | 'stopped' | 'error' | 'done'; error?: string }
const STORE = 'fdz.chat'
const PROMPTS = ['加班到九点，想吃点热乎的，别太贵', '最近在减脂，有什么不像吃草的？', '请客户吃饭，安静一点、人均两百以内', '哪家外卖千万别点？']

function load(): Msg[] {
  try { return JSON.parse(sessionStorage.getItem(STORE) ?? '[]') } catch { return [] }
}

export default function Ask() {
  const { config } = useSession()
  const params = new URLSearchParams(useSearch())
  const eventId = params.get('event')
  const [msgs, setMsgs] = useState<Msg[]>(load)
  const [draft, setDraft] = useState(params.get('q') ?? '')
  const [running, setRunning] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const bottom = useRef<HTMLDivElement>(null)
  const places = useApi<{ places: Place[] }>('/places')
  const event = useApi<{ event: DinnerEvent }>(eventId ? `/events/${eventId}` : null)
  const byId = new Map(places.data?.places.map((p) => [p.id, p]))

  useEffect(() => { sessionStorage.setItem(STORE, JSON.stringify(msgs.filter((m) => m.state !== 'streaming'))) }, [msgs])
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }) }, [msgs])
  useEffect(() => () => abort.current?.abort(), [])

  const patchLast = (fn: (m: Msg) => Msg) => setMsgs((all) => [...all.slice(0, -1), fn(all[all.length - 1])])

  const send = async (text = draft) => {
    const content = text.trim()
    if (!content || running) return
    const history = [...msgs.filter((m) => m.state !== 'error'), { role: 'user' as const, content }]
    setMsgs([...history, { role: 'assistant', content: '', state: 'streaming' }])
    setDraft('')
    setRunning(true)
    const ac = new AbortController()
    abort.current = ac
    try {
      for await (const ev of sse('/ai/chat', { messages: history.map(({ role, content }) => ({ role, content })), eventId }, ac.signal)) {
        if (ev.event === 'delta') patchLast((m) => ({ ...m, content: m.content + ev.data }))
        if (ev.event === 'error') patchLast((m) => ({ ...m, state: 'error', error: String(ev.data) }))
        if (ev.event === 'done') patchLast((m) => ({ ...m, state: 'done' }))
      }
      patchLast((m) => (m.state === 'streaming' ? { ...m, state: 'done' } : m))
    } catch (e) {
      if (ac.signal.aborted) patchLast((m) => ({ ...m, state: 'stopped' }))
      else patchLast((m) => ({ ...m, state: 'error', error: (e as Error).message }))
    } finally {
      setRunning(false)
      abort.current = null
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-10rem)] max-w-3xl flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">问饭搭子</h1>
          <p className="mt-1.5 text-muted-foreground">
            它只按平台上同事的真实评价回答{config.ai.enabled ? `，模型：${config.ai.model}` : '。AI 还没接入，现在只能给出按口碑排序的结果'}。
          </p>
        </div>
        {msgs.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => { abort.current?.abort(); setMsgs([]) }}>
            <Eraser data-icon="inline-start" aria-hidden />清空对话
          </Button>
        )}
      </div>

      {event.data && (
        <Notice>正在讨论饭局「<Link href={`/events/${eventId}`} className="underline">{event.data.event.title}</Link>」，饭搭子会参考它的人数、预算和候选票数。</Notice>
      )}

      {!msgs.length && (
        <div className="grid gap-2 sm:grid-cols-2">
          {PROMPTS.map((p) => (
            <button key={p} type="button" onClick={() => send(p)} className="rounded-3xl bg-card p-5 text-left text-[15px] font-medium shadow-soft outline-none transition-all hover:-translate-y-0.5 hover:shadow-lift focus-visible:ring-4 focus-visible:ring-ring/15">
              {p}
            </button>
          ))}
        </div>
      )}

      <ol className="flex-1 space-y-5" aria-live="polite">
        {msgs.map((m, i) => (
          <li key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex items-start gap-3'}>
            {m.role === 'user' ? (
              <p className="max-w-[80%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-foreground px-4 py-2.5 text-[15px] text-background">{m.content}</p>
            ) : (
              <>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-brand-foreground"><Utensils className="size-4" aria-hidden /></span>
              <div className="min-w-0 max-w-[88%] rounded-3xl rounded-tl-lg bg-card px-5 py-3.5 text-[15px] leading-relaxed shadow-soft">
                {m.content ? <RichText text={m.content} byId={byId} /> : m.state === 'streaming' && <p className="text-muted-foreground">正在翻同事的评价……</p>}
                {m.state === 'stopped' && <p className="mt-2 text-xs text-muted-foreground">已停止，上面是停止前的回答。</p>}
                {m.state === 'error' && <Notice tone="error" className="mt-2">回答中断：{m.error}。可以再发一次。</Notice>}
              </div>
              </>
            )}
          </li>
        ))}
      </ol>
      <div ref={bottom} />

      <form
        onSubmit={(e) => { e.preventDefault(); void send() }}
        className="sticky bottom-24 flex items-end gap-2 rounded-[28px] bg-card p-2 pl-4 shadow-lift md:bottom-6"
      >
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send() } }}
          placeholder="说说你现在想吃什么、几个人、预算多少"
          rows={1}
          className="max-h-40 min-h-10 resize-none border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
          aria-label="输入问题"
        />
        {running ? (
          <Button type="button" size="icon-lg" variant="outline" onClick={() => abort.current?.abort()} aria-label="停止回答">
            <Square aria-hidden />
          </Button>
        ) : (
          <Button type="submit" size="icon-lg" disabled={!draft.trim()} aria-label="发送">
            <ArrowUp aria-hidden />
          </Button>
        )}
      </form>
    </div>
  )
}

// 轻量渲染：段落、列表、**加粗**、[[店铺ID]] → 店铺链接
function inline(text: string, byId: Map<number, Place>): ReactNode[] {
  return text.split(/(\[\[\d+\]\]|\*\*[^*]+\*\*)/g).map((part, i) => {
    const ref = part.match(/^\[\[(\d+)\]\]$/)
    if (ref) {
      const p = byId.get(Number(ref[1]))
      return p ? (
        <Link key={i} href={`/places/${p.id}`} className="mx-0.5 inline-flex translate-y-1 items-center gap-1.5 rounded-full bg-accent py-0.5 pl-0.5 pr-2.5 align-baseline text-sm font-semibold text-accent-foreground hover:bg-brand hover:text-brand-foreground">
          <Cover place={p} rounded="rounded-full" className="size-5" />
          {p.name}{p.price != null && <span className="num text-xs font-normal opacity-80">¥{p.price}</span>}
        </Link>
      ) : <span key={i}>店铺#{ref[1]}</span>
    }
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{inline(part.slice(2, -2), byId)}</strong>
    return <Fragment key={i}>{part}</Fragment>
  })
}

function RichText({ text, byId }: { text: string; byId: Map<number, Place> }) {
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  const flush = () => {
    if (!list) return
    const Tag = list.ordered ? 'ol' : 'ul'
    blocks.push(<Tag key={blocks.length} className={`my-2 space-y-1 pl-5 ${list.ordered ? 'list-decimal' : 'list-disc'}`}>{list.items.map((it, i) => <li key={i}>{inline(it, byId)}</li>)}</Tag>)
    list = null
  }
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    const ul = line.match(/^[-*•]\s+(.*)$/)
    const ol = line.match(/^\d+[.、)]\s*(.*)$/)
    if (ul || ol) {
      const ordered = Boolean(ol)
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] } }
      list.items.push((ul ?? ol)![1])
      continue
    }
    flush()
    if (!line) continue
    const h = line.match(/^#{1,4}\s+(.*)$/)
    blocks.push(h ? <p key={blocks.length} className="mt-2 font-bold">{inline(h[1], byId)}</p> : <p key={blocks.length} className="my-1.5">{inline(line, byId)}</p>)
  }
  flush()
  return <>{blocks}</>
}
