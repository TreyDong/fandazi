import { useEffect, useState } from 'react'
import { Link, Route, Switch, useLocation } from 'wouter'
import { MotionConfig } from 'motion/react'
import { CalendarHeart, Compass, LogOut, MessageCircle, Moon, Plus, Store, Sun } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Logo, Notice, UserAvatar } from '@/components/bits'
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
  { href: '/', label: '今天吃什么', short: '首页', icon: Compass },
  { href: '/places', label: '店铺', short: '店铺', icon: Store },
  { href: '/events', label: '饭局', short: '饭局', icon: CalendarHeart },
  { href: '/ask', label: '问饭搭子', short: '问问', icon: MessageCircle },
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

  useEffect(() => { window.scrollTo(0, 0) }, [location])

  const logout = async () => { await api('/logout', { method: 'POST' }); setUser(null) }
  const isActive = (href: string) => (href === '/' ? location === '/' : location.startsWith(href))

  if (error) return <div className="mx-auto max-w-md p-8"><Notice tone="error">{error}</Notice></div>
  if (!config || user === undefined) return <div className="grid min-h-dvh place-items-center text-sm text-muted-foreground">正在开饭…</div>
  if (!user) return <MotionConfig reducedMotion="user"><Onboarding config={config} onDone={setUser} /></MotionConfig>

  return (
    <SessionContext.Provider value={{ user, config, setUser }}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider>
          <div className="min-h-dvh">
            <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl">
              <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 md:px-8">
                <Logo />
                <nav className="mx-auto hidden items-center gap-1 rounded-full bg-card p-1 shadow-soft md:flex" aria-label="主导航">
                  {NAV.map((n) => (
                    <Link
                      key={n.href}
                      href={n.href}
                      aria-current={isActive(n.href) ? 'page' : undefined}
                      className={cn(
                        'rounded-full px-4 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-4 focus-visible:ring-ring/15',
                        isActive(n.href) ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {n.label}
                    </Link>
                  ))}
                </nav>
                <div className="ml-auto flex items-center gap-1.5 md:ml-0">
                  <Link href="/places/new" className={cn(buttonVariants({ variant: 'outline' }), 'hidden bg-card lg:inline-flex')}>
                    <Plus data-icon="inline-start" aria-hidden />加一家店
                  </Link>
                  <Tooltip>
                    <TooltipTrigger render={<Button variant="ghost" size="icon" aria-label={theme === 'dark' ? '切换到浅色' : '切换到深色'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />}>
                      {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
                    </TooltipTrigger>
                    <TooltipContent>{theme === 'dark' ? '浅色' : '深色'}</TooltipContent>
                  </Tooltip>
                  <span className="flex items-center gap-2 rounded-full bg-card py-1 pl-1 pr-1 shadow-soft">
                    <UserAvatar user={user} size={30} />
                    <span className="hidden pr-1 text-sm font-medium sm:inline">{user.name}</span>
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
              </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 pb-28 pt-8 md:px-8 md:pb-16">
              <Switch>
                <Route path="/" component={Home} />
                <Route path="/places" component={Places} />
                <Route path="/places/new" component={NewPlace} />
                <Route path="/places/:id">{(p) => <PlaceDetail id={Number(p.id)} />}</Route>
                <Route path="/events" component={Events} />
                <Route path="/events/:id">{(p) => <EventDetail id={Number(p.id)} />}</Route>
                <Route path="/ask" component={Ask} />
                <Route><Notice>这一页不存在。<Link href="/" className="font-medium text-foreground underline">回首页</Link></Notice></Route>
              </Switch>
            </main>

            <nav className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-5 rounded-full bg-card/90 p-1.5 shadow-lift backdrop-blur-xl md:hidden" aria-label="主导航">
              {NAV.slice(0, 2).map((n) => <TabLink key={n.href} {...n} active={isActive(n.href)} />)}
              <Link href="/places/new" aria-label="加一家店" className="mx-auto grid size-12 place-items-center rounded-full bg-brand text-brand-foreground shadow-soft">
                <Plus className="size-6" aria-hidden />
              </Link>
              {NAV.slice(2).map((n) => <TabLink key={n.href} {...n} active={isActive(n.href)} />)}
            </nav>
          </div>
          <Toaster theme={theme} position="top-center" />
        </TooltipProvider>
      </MotionConfig>
    </SessionContext.Provider>
  )
}

function TabLink({ href, short, icon: Icon, active }: (typeof NAV)[number] & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn('flex flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium', active ? 'text-foreground' : 'text-muted-foreground')}
    >
      <Icon className={cn('size-5', active && 'fill-brand/40')} aria-hidden />
      {short}
    </Link>
  )
}
