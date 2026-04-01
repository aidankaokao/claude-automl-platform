import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { settingsApi } from '@/api/settings'

interface SettingsStore {
  timezone: string
  loaded: boolean
  setTimezone: (tz: string) => void
  fetchSettings: () => Promise<void>
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      timezone: 'Asia/Taipei',
      loaded: false,
      setTimezone: (tz: string) => set({ timezone: tz }),
      fetchSettings: async () => {
        try {
          const data = await settingsApi.get()
          set({ timezone: data.timezone, loaded: true })
        } catch {
          set({ loaded: true })
        }
      },
    }),
    { name: 'automl-settings' }
  )
)
