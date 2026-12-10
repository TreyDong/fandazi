import { useState } from 'react'
import { Link } from 'wouter'
import { Dices } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Place } from '@/shared/types'

const FILLS = ['var(--muted)', 'var(--brand)']
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Wheel({ places }: { places: Place[] }) {
  const [turn, setTurn] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState<Place | null>(null)
  const n = places.length
  const seg = 360 / n
  const R = 140

  const spin = () => {
    const idx = Math.floor(Math.random() * n)
    // 指针在正上方：把第 idx 块的中线转到 0°
    const target = 360 - (idx * seg + seg / 2)
    const base = turn - (turn % 360)
    setWinner(null)
    setSpinning(true)
    setTurn(base + 360 * 5 + target)
    window.setTimeout(() => { setSpinning(false); setWinner(places[idx]) }, reduced() ? 50 : 3200)
  }

  const arc = (i: number) => {
    const a0 = ((i * seg - 90) * Math.PI) / 180
    const a1 = (((i + 1) * seg - 90) * Math.PI) / 180
    return `M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        <svg viewBox="-150 -160 300 310" className="w-72 max-w-full" role="img" aria-label={`转盘上有 ${n} 家店`}>
          <g style={{ transform: `rotate(${turn}deg)`, transition: spinning && !reduced() ? 'transform 3.2s cubic-bezier(.12,.7,.15,1)' : 'none' }}>
            {places.map((p, i) => {
              const mid = i * seg + seg / 2
              // 下半圈的字反过来写，保证转停后读得顺
              const flip = mid > 90 && mid < 270
              return (
                <g key={p.id}>
                  <path d={arc(i)} fill={FILLS[i % 2]} stroke="var(--card)" strokeWidth="2" />
                  <text
                    transform={`rotate(${mid}) translate(0 ${-R + 22}) rotate(${flip ? -90 : 90})`}
                    fontSize="12" fontWeight="600" fill={i % 2 ? 'var(--brand-foreground)' : 'var(--foreground)'} dominantBaseline="middle" textAnchor={flip ? 'end' : 'start'}
                  >
                    {p.name.length > 7 ? `${p.name.slice(0, 7)}…` : p.name}
                  </text>
                </g>
              )
            })}
            <circle r="22" fill="var(--card)" />
          </g>
          <path d="M-10 -158 L10 -158 L0 -132 Z" fill="var(--foreground)" />
        </svg>
      </div>
      <div className="min-h-14 text-center" aria-live="polite">
        {winner ? (
          <p>
            命运说<Link href={`/places/${winner.id}`} className="mt-1 block text-2xl font-extrabold hover:underline">{winner.name}</Link>
            <span className="block text-xs text-muted-foreground">{winner.stats.must} 人闭眼冲，{winner.stats.avoid} 人踩雷</span>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">{spinning ? '转着呢……' : '选择困难就交给它'}</p>
        )}
      </div>
      <Button size="lg" onClick={spin} disabled={spinning || n < 2}>
        <Dices data-icon="inline-start" aria-hidden />
        {winner ? '不服，再转' : '转一下'}
      </Button>
    </div>
  )
}
