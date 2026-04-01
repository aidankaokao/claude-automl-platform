import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Theme = 'light' | 'dark'

interface ThemeStore {
  theme: Theme
  toggleTheme: () => void
  setTheme: (theme: Theme) => void
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set) => ({
      theme: 'dark',
      toggleTheme: () =>
        set((state) => {
          const next = state.theme === 'dark' ? 'light' : 'dark'
          document.documentElement.classList.toggle('dark', next === 'dark')
          return { theme: next }
        }),
      setTheme: (theme) => {
        document.documentElement.classList.toggle('dark', theme === 'dark')
        set({ theme })
      },
    }),
    { name: 'automl-theme' }
  )
)

// Initialize theme on load
const initTheme = () => {
  const stored = localStorage.getItem('automl-theme')
  let theme: Theme = 'dark'
  if (stored) {
    try {
      theme = JSON.parse(stored).state?.theme ?? 'dark'
    } catch {}
  }
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

initTheme()
