import { useState } from 'react'
import { Link } from 'wouter'
import { RefreshCw, Utensils } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Notice } from './bits'
import type { PickResult } from '@/shared/types'
import { KINDS } from '@/shared/vocab'

function nextTicketNo() {
  const n = Number(localStorage.getItem('fdz.ticket') ?? '0') + 1
  localStorage.setItem('fdz.ticket', String(n))
  return String(n).padStart(4, '0')
}

export function Receipt({ result, model, onAgain, onChoose, busy }: {
  result: PickResult
  model: string | null
  onAgain: () => void
  onChoose: (placeId: number) => void
  busy: boolean
}) {
  // 每张新小票一个流水号（组件按推荐结果重新挂载）
  const [{ no, time }] = useState(() => ({
    no: nextTicketNo(),
    time: new Date().toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }),
  }))
  const witnesses = result.picks.reduce((n, p) => n + p.place.stats.visitors, 0)

  return (
    <div className="relative mx-auto w-full max-w-md">
      <article className="receipt printing relative px-5 text-sm text-foreground shadow-[0_1px_0_var(--border)]" aria-live="polite">
        <header className="text-center">
          <p className="text-base font-bold">饭搭子小票</p>
          <p className="num mt-1 flex justify-between text-xs text-muted-foreground">
            <span>No.{no}</span>
            <span>{time}</span>
          </p>
        </header>
        <div className="receipt-rule my-3" />
        <p className={`min-h-16 text-lg font-bold leading-snug ${witnesses > 0 ? "pr-20" : ""}`}>{result.headline}</p>
        {result.picks.length > 0 && <div className="receipt-rule my-3" />}
        <ol className="space-y-4">
          {result.picks.map((p, i) => (
            <li key={p.place.id} className="grid grid-cols-[1.25rem_1fr] gap-x-1">
              <span className="num pt-0.5 text-muted-foreground">{i + 1}</span>
              <div className="min-w-0">
                <div className="flex items-baseline justify-between gap-3">
                  <Link href={`/places/${p.place.id}`} className="font-semibold underline-offset-4 hover:underline">{p.place.name}</Link>
                  <span className="num shrink-0">{p.place.price != null ? `¥${p.place.price}` : '¥?'}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {[p.place.kinds.map((k) => KINDS[k]).join('/'), p.place.cuisine, p.place.distance].filter(Boolean).join('，')}
                </p>
                {p.line && <p className="mt-1">{p.line}</p>}
                {p.reasons.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                    {p.reasons.map((r) => <li key={r}>+ {r}</li>)}
                  </ul>
                )}
                {p.place.topDishes.length > 0 && (
                  <p className="mt-1 text-xs">必点：{p.place.topDishes.slice(0, 3).map((d) => d.name).join('、')}</p>
                )}
                {i === 0 && (
                  <Button size="sm" className="mt-2" onClick={() => onChoose(p.place.id)}>
                    <Utensils data-icon="inline-start" aria-hidden />
                    就吃这家
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ol>
        <div className="receipt-rule my-3" />
        <footer className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>出票：{result.source === 'ai' ? `饭搭子 AI${model ? `（${model}）` : ''}` : '同事口碑规则'}</span>
          <Button variant="outline" size="sm" onClick={onAgain} disabled={busy}>
            <RefreshCw data-icon="inline-start" className={busy ? 'animate-spin' : ''} aria-hidden />
            换一批
          </Button>
        </footer>
      </article>
      {witnesses > 0 && (
        <div
          className="stamp-in pointer-events-none absolute right-2 top-[4.5rem] grid size-20 place-items-center rounded-full border-[3px] border-stamp text-center font-bold leading-tight text-stamp"
          style={{ transform: 'rotate(-14deg)' }}
          aria-label={`${witnesses} 人次同事实测`}
        >
          <span className="text-[11px]">同事实测<br /><span className="num text-lg">{witnesses}</span><br />人次</span>
        </div>
      )}
      {result.aiError && <Notice tone="warn" className="mt-3">AI 这次没接上：{result.aiError}。上面是按同事口碑排的。</Notice>}
    </div>
  )
}
