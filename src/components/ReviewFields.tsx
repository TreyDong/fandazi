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

export function ReviewFields({ draft, onChange, idPrefix = 'r' }: { draft: ReviewDraft; onChange: (d: ReviewDraft) => void; idPrefix?: string }) {
  const set = <K extends keyof ReviewDraft>(k: K, v: ReviewDraft[K]) => onChange({ ...draft, [k]: v })
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label id={`${idPrefix}-verdict`}>一句话评价</Label>
        <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby={`${idPrefix}-verdict`}>
          {(Object.keys(VERDICTS) as Verdict[]).map((v) => {
            const { icon: Icon, cls } = VERDICT_STYLE[v]
            const on = draft.verdict === v
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => set('verdict', v)}
                className={cn(
                  'flex flex-col items-center gap-0.5 rounded-lg border-2 px-2 py-3 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/40',
                  on ? cls : 'border-border bg-card hover:border-foreground/30',
                  on && 'border-current',
                )}
              >
                <Icon className="size-5" aria-hidden />
                <span className="font-semibold">{VERDICTS[v]}</span>
                <span className="text-xs opacity-75">{HINT[v]}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-dishes`}>{draft.verdict === 'avoid' ? '踩雷的菜' : '推荐的菜'}（用逗号隔开）</Label>
          <Input id={`${idPrefix}-dishes`} value={draft.dishes} onChange={(e) => set('dishes', e.target.value)} placeholder="酸菜鱼，豆花" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-price`}>人均（元）</Label>
          <Input id={`${idPrefix}-price`} inputMode="numeric" value={draft.price} onChange={(e) => set('price', e.target.value.replace(/\D/g, ''))} placeholder="35" className="num" />
        </div>
      </div>
      <div className="space-y-2">
        <Label id={`${idPrefix}-scene`}>什么场合吃的</Label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={`${idPrefix}-scene`}>
          {SCENES.map((s) => <Chip key={s} pressed={draft.scene === s} onClick={() => set('scene', draft.scene === s ? '' : s)} className="h-7 px-2.5 text-xs">{s}</Chip>)}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-content`}>想跟同事说的</Label>
        <Textarea id={`${idPrefix}-content`} value={draft.content} onChange={(e) => set('content', e.target.value)} rows={3} maxLength={300} placeholder="分量、口味、送餐速度、坑在哪……说具体点，AI 也会参考" />
      </div>
    </div>
  )
}
