import { useLocation } from 'react-router-dom'
import { ThemeToggle } from './ThemeToggle'

const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/datasets': '資料集管理',
  '/features': '特徵工程',
  '/models': '模型庫',
  '/training': '模型訓練',
  '/export': '模型匯出',
  '/settings': '設定',
}

export function Header() {
  const location = useLocation()

  const title = Object.entries(PAGE_TITLES).reduce((match, [path, label]) => {
    if (location.pathname === path) return label
    if (path !== '/' && location.pathname.startsWith(path)) return label
    return match
  }, 'AutoML Platform')

  return (
    <header className="flex items-center h-14 px-6 border-b bg-background/80 backdrop-blur-sm sticky top-0 z-10">
      <h1 className="text-base font-semibold text-foreground flex-1">{title}</h1>
      <div className="flex items-center gap-2">
        <ThemeToggle />
      </div>
    </header>
  )
}
