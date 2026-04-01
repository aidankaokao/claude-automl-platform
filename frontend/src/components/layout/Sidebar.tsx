import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Database,
  Wrench,
  BrainCircuit,
  FlaskConical,
  Package,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Settings,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/datasets', icon: Database, label: '資料集' },
  { to: '/features', icon: Wrench, label: '特徵工程' },
  { to: '/models', icon: BrainCircuit, label: '模型庫' },
  { to: '/training', icon: FlaskConical, label: '模型訓練' },
  { to: '/export', icon: Package, label: '模型匯出' },
  { to: '/tutorial', icon: BookOpen, label: '使用教學' },
  { to: '/settings', icon: Settings, label: '設定' },
]

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  return (
    <aside
      className={cn(
        'flex flex-col h-full transition-all duration-200 ease-in-out',
        'border-r',
        'bg-[hsl(var(--sidebar-bg))]',
        'border-[hsl(var(--sidebar-border))]',
        collapsed ? 'w-16' : 'w-60'
      )}
    >
      {/* Logo / Brand */}
      <div className={cn(
        'flex items-center h-14 px-3 border-b border-[hsl(var(--sidebar-border))]',
        collapsed ? 'justify-center' : 'gap-2'
      )}>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary shrink-0">
          <Cpu className="h-4 w-4 text-primary-foreground" />
        </div>
        {!collapsed && (
          <span className="font-semibold text-sm text-[hsl(var(--sidebar-text))] truncate">
            AutoML Platform
          </span>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 space-y-0.5 px-2 overflow-y-auto scrollbar-thin">
        {NAV_ITEMS.map(({ to, icon: Icon, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-2.5 py-2 text-sm font-medium',
                'transition-colors duration-100',
                collapsed ? 'justify-center px-2' : '',
                isActive
                  ? 'bg-[hsl(var(--sidebar-active-bg))] text-[hsl(var(--sidebar-active-text))]'
                  : 'text-[hsl(var(--sidebar-text))] hover:bg-[hsl(var(--sidebar-hover-bg))] hover:text-[hsl(var(--sidebar-text))]'
              )
            }
            title={collapsed ? label : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Collapse toggle */}
      <div className="p-2 border-t border-[hsl(var(--sidebar-border))]">
        <button
          onClick={onToggle}
          className={cn(
            'flex w-full items-center rounded-md px-2.5 py-2 text-sm',
            'text-[hsl(var(--sidebar-muted))] hover:text-[hsl(var(--sidebar-text))]',
            'hover:bg-[hsl(var(--sidebar-hover-bg))] transition-colors duration-100',
            collapsed ? 'justify-center' : 'gap-3'
          )}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span>收合選單</span>
            </>
          )}
        </button>
      </div>
    </aside>
  )
}
