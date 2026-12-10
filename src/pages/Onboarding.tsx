import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Notice } from '@/components/bits'
import { api } from '@/lib/api'
import type { AppConfig, User } from '@/shared/types'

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
    <div className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm">
        <h1 className="text-4xl font-black leading-tight">饭搭子</h1>
        <p className="mt-2 text-muted-foreground">同事真吃过的店，才算数。外卖、到店、聚餐都在这儿问。</p>
        {config.auth.mode === 'remote' ? (
          <div className="mt-6 space-y-3">
            <Notice>需要先登录公司账号。</Notice>
            {config.auth.loginUrl && (
              <Button className="w-full" onClick={() => (window.location.href = config.auth.loginUrl!)}>去登录</Button>
            )}
          </div>
        ) : (
          <form onSubmit={submit} className="receipt mt-6 space-y-4 px-5">
            <div className="space-y-1.5">
              <Label htmlFor="name">花名</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="同事们认得出你就行" maxLength={20} autoFocus required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dept">部门（选填）</Label>
              <Input id="dept" value={dept} onChange={(e) => setDept(e.target.value)} placeholder="比如：研发" maxLength={20} />
            </div>
            {error && <Notice tone="error">{error}</Notice>}
            <Button type="submit" className="w-full" disabled={busy || !name.trim()}>{busy ? '正在入座…' : '入座'}</Button>
            <p className="text-xs text-muted-foreground">现在是开发登录模式。接入公司身份接口后，这一步会自动跳过。</p>
          </form>
        )}
      </div>
    </div>
  )
}
