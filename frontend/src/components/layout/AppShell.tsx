import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { useSettingsStore } from '@/stores/settingsStore'

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const fetchSettings = useSettingsStore(s => s.fetchSettings)

  useEffect(() => { fetchSettings() }, [fetchSettings])

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(v => !v)} />
      <div className="flex flex-col flex-1 overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-6 scrollbar-thin">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
