import { useState } from 'react'
import { Link } from 'wouter'
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { Check, Heart, Sparkles, Utensils, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Cover, Notice, Skeleton } from './bits'
import type { Pick_, PickResult, Place } from '@/shared/types'
import { KINDS } from '@/shared/vocab'

const SWIPE = 110

export function PickDeck({ result, busy, model, teaser, onMore, onChoose }: {
  result: PickResult | null
  busy: boolean
  model: string | null
  teaser: Place[]
  onMore: () => void
  onChoose: (placeId: number) => void
}) {
  const [index, setIndex] = useState(0)
  const [dir, setDir] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const [lastResult, setLastResult] = useState(result)
  if (result !== lastResult) { setLastResult(result); setIndex(0); setChosen(null) }

  if (busy && !result) return <DeckSkeleton />
  if (!result) return <Teaser places={teaser} />

  const picks = result.picks
  const rest = picks.slice(index, index + 3)

  const skip = () => {
    setDir(-1)
    if (index + 1 >= picks.length) { setIndex(index + 1); onMore() } else setIndex(index + 1)
  }
  const choose = (p: Pick_) => { setDir(1); setChosen(p.place.id); onChoose(p.place.id) }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xl font-bold leading-snug" aria-live="polite">{result.headline}</p>
        {picks.length > 0 && !chosen && (
          <span className="num mt-1 shrink-0 rounded-full bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground shadow-soft">
            {Math.min(index + 1, picks.length)} / {picks.length}
          </span>
        )}
      </div>

      <div className="relative aspect-[4/5] w-full sm:aspect-[5/6]">
        {busy && index >= picks.length ? (
          <DeckSkeleton bare />
        ) : chosen ? (
          <ChosenCard pick={picks.find((p) => p.place.id === chosen)!} />
        ) : (
          <AnimatePresence custom={dir} initial={false}>
            {[...rest].reverse().map((p) => {
              const depth = rest.indexOf(p)
              return (
                <SwipeCard
                  key={p.place.id}
                  pick={p}
                  rank={picks.indexOf(p) + 1}
                  depth={depth}
                  source={result.source}
                  model={model}
                  onSkip={skip}
                  onChoose={() => choose(p)}
                />
              )
            })}
          </AnimatePresence>
        )}
      </div>

      {!chosen && rest[0] && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="icon-lg" className="size-14 bg-card shadow-soft" onClick={skip} aria-label="换一家">
            <X className="size-6" aria-hidden />
          </Button>
          <Button size="lg" className="h-14 px-8 text-base shadow-lift" onClick={() => choose(rest[0])}>
            <Utensils data-icon="inline-start" aria-hidden />就它了
          </Button>
        </div>
      )}
      {!chosen && rest[0] && <p className="text-center text-xs text-muted-foreground">卡片往左滑换一家，往右滑就吃它</p>}
      {result.aiError && <Notice tone="warn">AI 这次没接上（{result.aiError}），先按同事口碑排的。</Notice>}
    </div>
  )
}

function SwipeCard({ pick, rank, depth, source, model, onSkip, onChoose }: {
  pick: Pick_; rank: number; depth: number; source: 'ai' | 'rule'; model: string | null
  onSkip: () => void; onChoose: () => void
}) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-240, 240], [-14, 14])
  const yes = useTransform(x, [20, SWIPE], [0, 1])
  const no = useTransform(x, [-SWIPE, -20], [1, 0])
  const top = depth === 0
  const p = pick.place

  const end = (_: unknown, info: PanInfo) => {
    if (info.offset.x > SWIPE) onChoose()
    else if (info.offset.x < -SWIPE) onSkip()
  }

  return (
    <motion.article
      className="absolute inset-0 flex cursor-grab flex-col overflow-hidden rounded-[28px] bg-card shadow-lift active:cursor-grabbing"
      style={{ x: top ? x : 0, rotate: top ? rotate : 0, zIndex: 10 - depth }}
      initial={{ scale: 0.9, y: 30, opacity: 0 }}
      animate={{ scale: 1 - depth * 0.05, y: depth * 18, opacity: depth > 2 ? 0 : 1 }}
      variants={{ gone: (d: number) => ({ x: d * 520, rotate: d * 18, opacity: 0, transition: { duration: 0.32 } }) }}
      exit="gone"
      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
      drag={top ? 'x' : false}
      dragSnapToOrigin
      onDragEnd={end}
      aria-hidden={!top}
    >
      <div className="relative min-h-0 flex-1">
        <Cover place={p} rounded="rounded-none" className="pointer-events-none absolute inset-0 h-full select-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/10" aria-hidden />
        <div className="absolute inset-x-4 top-4 flex items-center justify-between">
          <span className="rounded-full bg-brand px-3 py-1 text-xs font-bold text-brand-foreground">第 {rank} 推荐</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
            <Sparkles className="size-3.5" aria-hidden />{source === 'ai' ? `AI 推荐${model ? `，${model}` : ''}` : '按同事口碑'}
          </span>
        </div>
        {top && (
          <>
            <motion.span style={{ opacity: yes }} className="absolute left-5 top-16 rotate-[-10deg] rounded-xl border-4 border-brand px-3 py-1 text-2xl font-black text-brand">就它了</motion.span>
            <motion.span style={{ opacity: no }} className="absolute right-5 top-16 rotate-[10deg] rounded-xl border-4 border-white px-3 py-1 text-2xl font-black text-white">换一家</motion.span>
          </>
        )}
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <Link href={`/places/${p.id}`} className="text-2xl font-extrabold leading-tight hover:underline" draggable={false}>{p.name}</Link>
          <p className="mt-1 text-sm text-white/85">
            {[p.kinds.map((k) => KINDS[k]).join(' / '), p.cuisine, p.price != null ? `¥${p.price}/人` : null, p.distance].filter(Boolean).join('，')}
          </p>
        </div>
      </div>
      <div className="space-y-3 p-5">
        {pick.line && <p className="text-[15px] font-medium leading-relaxed">{pick.line}</p>}
        <div className="flex flex-wrap gap-1.5">
          {pick.reasons.map((r) => (
            <span key={r} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
              <Check className="size-3 text-success" aria-hidden />{r}
            </span>
          ))}
          {p.topDishes.slice(0, 2).map((d) => (
            <span key={d.name} className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">必点 {d.name}</span>
          ))}
        </div>
      </div>
    </motion.article>
  )
}

function ChosenCard({ pick }: { pick: Pick_ }) {
  const p = pick.place
  return (
    <motion.div
      initial={{ scale: 0.92, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="absolute inset-0 overflow-hidden rounded-[28px] shadow-lift"
    >
      <Cover place={p} rounded="rounded-none" className="absolute inset-0 h-full" />
      <div className="absolute inset-0 bg-black/55" aria-hidden />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
        <span className="grid size-16 place-items-center rounded-full bg-brand text-brand-foreground"><Heart className="size-8" fill="currentColor" aria-hidden /></span>
        <p className="text-sm text-white/80">已记一次吃过</p>
        <p className="text-3xl font-extrabold">就吃{p.name}</p>
        <Link href={`/places/${p.id}#review`} className="mt-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black">吃完回来写评价</Link>
      </div>
    </motion.div>
  )
}

function Teaser({ places }: { places: Place[] }) {
  const show = places.slice(0, 3)
  return (
    <div className="relative aspect-[4/5] w-full sm:aspect-[5/6]">
      {show.map((p, i) => (
        <div
          key={p.id}
          className="absolute inset-0 overflow-hidden rounded-[28px] shadow-lift"
          style={{ transform: `rotate(${[-7, 5, 0][i]}deg) translateY(${[24, 12, 0][i]}px) scale(${[0.9, 0.95, 1][i]})`, zIndex: i }}
          aria-hidden
        >
          <Cover place={p} rounded="rounded-none" className="h-full" />
        </div>
      ))}
      <div className="absolute inset-0 z-10 flex flex-col justify-end overflow-hidden rounded-[28px] bg-gradient-to-t from-black/80 via-black/20 to-transparent p-6 text-white">
        <p className="text-2xl font-extrabold leading-tight">选好状态，<br />点「帮我挑」发牌</p>
        <p className="mt-2 text-sm text-white/80">每一张都有同事真吃过。不想吃就滑走。</p>
      </div>
    </div>
  )
}

function DeckSkeleton({ bare }: { bare?: boolean }) {
  const card = <Skeleton className="absolute inset-0 rounded-[28px]" />
  return bare ? card : <div className="relative aspect-[4/5] w-full sm:aspect-[5/6]" role="status" aria-label="正在挑">{card}</div>
}
