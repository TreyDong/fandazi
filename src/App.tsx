import { useEffect, useState } from 'react'
import { Link, Route, Switch, useLocation } from 'wouter'
import { LogOut, Moon, Plus, Sun } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Notice, UserAvatar } from '@/components/bits'
import { api } from '@/lib/api'
import { SessionContext, useTheme } from '@/lib/session'
import { cn } from '@/lib/utils'
import type { AppConfig, User } from '@/shared/types'
import Ask from '@/pages/Ask'
import EventDetail from '@/pages/EventDetail'
import Events from '@/pages/Events'
import Home from '@/pages/Home'
import NewPlace from '@/pages/NewPlace'
import Onboarding from '@/pages/Onboarding'
import PlaceDetail from '@/pages/PlaceDetail'
import Places from '@/pages/Places'

const NAV = [
  { href: '/', label: '今天吃什么' },
  { href: '/places', label: '店铺' },
  { href: '/events', label: '饭局' },
  { href: '/ask', label: '问饭搭子' },
]

export default function App() {
  const [theme, setTheme] = useTheme()
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [location] = useLocation()

  useEffect(() => {
    Promise.all([api<AppConfig>('/config'), api<{ user: User | null }>('/me')])
      .then(([c, m]) => { setConfig(c); setUser(m.user) })
      .catch((e) => setError((e as Error).message))
  }, [])

  const logout = async () => { await api('/logout', { method: 'POST' }); setUser(null) }

  if (error) return <div className="mx-auto max-w-md p-8"><Notice tone="error">{error}</Notice></div>
  if (!config || user === undefined) return <div className="p-8 text-sm text-muted-foreground">正在开饭……</div>
  if (!user) return <Onboarding config={config} onDone={setUser} />

  return (
    <SessionContext.Provider value={{ user, config, setUser }}>
      <TooltipProvider>
        <div className="min-h-dvh">
          <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
            <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
              <Link href="/" className="mr-auto shrink-0 text-lg font-black sm:mr-0">饭搭子</Link>
              <nav className="order-last -mx-1 flex w-full min-w-0 gap-1 overflow-x-auto sm:order-none sm:w-auto sm:flex-1" aria-label="主导航">
                {NAV.map((n) => {
                  const active = n.href === '/' ? location === '/' : location.startsWith(n.href)
                  return (
                    <Link
                      key={n.href}
                      href={n.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'shrink-0 rounded-md px-3 py-1.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/40',
                        active ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {n.label}
                    </Link>
                  )
                })}
              </nav>
              <Link href="/places/new" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'hidden sm:inline-flex')}>
                <Plus data-icon="inline-start" aria-hidden />加一家店
              </Link>
              <Tooltip>
                <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label={theme === 'dark' ? '切换到浅色' : '切换到深色'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />}>
                  {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
                </TooltipTrigger>
                <TooltipContent>{theme === 'dark' ? '浅色' : '深色'}</TooltipContent>
              </Tooltip>
              <span className="flex items-center gap-2">
                <UserAvatar user={user} />
                <span className="hidden text-sm md:inline">{user.name}</span>
                {config.auth.mode === 'dev' && (
                  <Tooltip>
                    <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label="换个花名" onClick={logout} />}>
                      <LogOut aria-hidden />
                    </TooltipTrigger>
                    <TooltipContent>换个花名</TooltipContent>
                  </Tooltip>
                )}
              </span>
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-6">
            <Switch>
              <Route path="/" component={Home} />
              <Route path="/places" component={Places} />
              <Route path="/places/new" component={NewPlace} />
              <Route path="/places/:id">{(p) => <PlaceDetail id={Number(p.id)} />}</Route>
              <Route path="/events" component={Events} />
              <Route path="/events/:id">{(p) => <EventDetail id={Number(p.id)} />}</Route>
              <Route path="/ask" component={Ask} />
              <Route><p className="text-sm text-muted-foreground">这页没有。<Link href="/" className="underline">回首页</Link></p></Route>
            </Switch>
          </main>
        </div>
        <Toaster theme={theme} position="top-center" />
      </TooltipProvider>
    </SessionContext.Provider>
  )
}
