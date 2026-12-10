import { createContext, useContext, useEffect, useState } from 'react'
import type { AppConfig, User } from '@/shared/types'

export type Session = { user: User; config: AppConfig; setUser: (u: User | null) => void }
export const SessionContext = createContext<Session | null>(null)
export const useSession = () => useContext(SessionContext)!

export type Theme = 'light' | 'dark'
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    (localStorage.getItem('fdz.theme') as Theme | null) ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('fdz.theme', theme)
  }, [theme])
  return [theme, setTheme] as const
}
