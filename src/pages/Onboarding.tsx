import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Logo, Notice } from '@/components/bits'
import { api } from '@/lib/api'
import type { AppConfig, User } from '@/shared/types'

const PHOTOS = ['/seed-covers/5.webp', '/seed-covers/1.webp', '/seed-covers/9.webp', '/seed-covers/7.webp']

export default function Onboarding({ config, onDone }: { config: AppConfig; onDone: (u: User) => void }) {
  const [name, setName] = useState('')
  const [dept, setDept] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await api<{ user: User }>('/dev-login', { body: { name, dept } })
      onDone(r.user)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="glow grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-12 md:px-16">
        <div className="mx-auto w-full max-w-sm space-y-8">
          <Logo />
          <div className="space-y-3">
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight">同事真吃过的，<br />才算数。</h1>
            <p className="text-muted-foreground">外卖、到店、部门聚餐，问问吃过的人。</p>
          </div>
          {config.auth.mode === 'remote' ? (
            <div className="space-y-3">
              <Notice>需要先登录公司账号。</Notice>
              {config.auth.loginUrl && <Button size="lg" className="w-full" onClick={() => (window.location.href = config.auth.loginUrl!)}>去登录</Button>}
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4 rounded-3xl bg-card p-6 shadow-soft">
              <div className="space-y-2">
                <Label htmlFor="name">花名</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="同事认得出你就行" maxLength={20} autoFocus required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dept">部门（选填）</Label>
                <Input id="dept" value={dept} onChange={(e) => setDept(e.target.value)} placeholder="研发" maxLength={20} />
              </div>
              {error && <Notice tone="error">{error}</Notice>}
              <Button type="submit" size="lg" className="w-full" disabled={busy || !name.trim()}>{busy ? '正在入座…' : '入座'}</Button>
              <p className="text-xs text-muted-foreground">现在是试用登录。接上公司账号后这一步会自动跳过。</p>
            </form>
          )}
        </div>
      </div>
      <div className="relative hidden overflow-hidden p-6 lg:block" aria-hidden>
        <div className="grid h-full grid-cols-2 grid-rows-3 gap-4">
          {PHOTOS.map((src, i) => (
            <img key={src} src={src} alt="" className={['row-span-2', '', 'row-span-2', ''][i] + ' h-full w-full rounded-[28px] object-cover shadow-lift'} />
          ))}
        </div>
      </div>
    </div>
  )
}
