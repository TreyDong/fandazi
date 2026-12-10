import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { Chip, VERDICT_STYLE } from './bits'
import { SCENES, VERDICTS, type Verdict } from '@/shared/vocab'

export type ReviewDraft = { verdict: Verdict | null; dishes: string; price: string; scene: string; content: string }
export const emptyDraft = (): ReviewDraft => ({ verdict: null, dishes: '', price: '', scene: '', content: '' })
export const draftBody = (d: ReviewDraft) => ({
  verdict: d.verdict,
  dishes: d.dishes.split(/[,，、\s]+/).filter(Boolean),
  price: d.price || null,
  scene: d.scene || null,
  content: d.content,
})

const HINT: Record<Verdict, string> = { must: '下次还点', ok: '能吃，不惊艳', avoid: '劝大家别点' }
const ON: Record<Verdict, string> = {
  must: 'bg-success/10 text-success ring-2 ring-success',
  ok: 'bg-muted text-foreground ring-2 ring-foreground/60',
  avoid: 'bg-destructive/10 text-destructive ring-2 ring-destructive',
}

export function ReviewFields({ draft, onChange, idPrefix = 'r' }: { draft: ReviewDraft; onChange: (d: ReviewDraft) => void; idPrefix?: string }) {
  const set = <K extends keyof ReviewDraft>(k: K, v: ReviewDraft[K]) => onChange({ ...draft, [k]: v })
  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <Label id={`${idPrefix}-verdict`}>一句话评价</Label>
        <div className="grid grid-cols-3 gap-3" role="group" aria-labelledby={`${idPrefix}-verdict`}>
          {(Object.keys(VERDICTS) as Verdict[]).map((v) => {
            const { icon: Icon } = VERDICT_STYLE[v]
            const on = draft.verdict === v
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => set('verdict', v)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-2xl px-2 py-4 text-sm outline-none transition-all focus-visible:ring-4 focus-visible:ring-ring/15 active:scale-[0.98]',
                  on ? ON[v] : 'bg-muted text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="size-6" aria-hidden />
                <span className="text-base font-bold">{VERDICTS[v]}</span>
                <span className="text-xs opacity-75">{HINT[v]}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-dishes`}>{draft.verdict === 'avoid' ? '踩雷的菜' : '推荐的菜'}（逗号隔开）</Label>
          <Input id={`${idPrefix}-dishes`} value={draft.dishes} onChange={(e) => set('dishes', e.target.value)} placeholder="酸菜鱼，豆花" />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-price`}>人均（元）</Label>
          <Input id={`${idPrefix}-price`} inputMode="numeric" value={draft.price} onChange={(e) => set('price', e.target.value.replace(/\D/g, ''))} placeholder="35" className="num" />
        </div>
      </div>
      <div className="space-y-2.5">
        <Label id={`${idPrefix}-scene`}>什么场合吃的</Label>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${idPrefix}-scene`}>
          {SCENES.map((s) => <Chip key={s} pressed={draft.scene === s} onClick={() => set('scene', draft.scene === s ? '' : s)} className="h-8 px-3 text-[13px]">{s}</Chip>)}
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-content`}>想跟同事说的</Label>
        <Textarea id={`${idPrefix}-content`} value={draft.content} onChange={(e) => set('content', e.target.value)} rows={3} maxLength={300} placeholder="分量、口味、送餐速度、坑在哪，说具体点，AI 也会参考" />
      </div>
    </div>
  )
}
