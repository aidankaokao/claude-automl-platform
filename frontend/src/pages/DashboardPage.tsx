import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Database, BrainCircuit, FlaskConical, TrendingUp, Plus, ArrowRight } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { datasetsApi } from '@/api/datasets'
import { trainingApi } from '@/api/training'
import { modelsApi } from '@/api/models'
import { formatDate, formatDuration, formatNumber } from '@/lib/utils'
import { STATUS_COLORS, TASK_TYPE_LABELS } from '@/lib/constants'
import type { TrainingRun } from '@/types/training'
import type { DatasetListItem } from '@/types/dataset'

interface Stats {
  datasets: number
  models: number
  runs: number
  bestAccuracy: number | null
}

export function DashboardPage() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<Stats | null>(null)
  const [recentRuns, setRecentRuns] = useState<TrainingRun[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [datasets, models, runs] = await Promise.all([
          datasetsApi.list(),
          modelsApi.list(),
          trainingApi.list(),
        ])

        const completedRuns = runs.filter(r => r.status === 'completed')
        let bestAccuracy: number | null = null
        for (const run of completedRuns) {
          try {
            const metrics = JSON.parse(run.metrics)
            const acc = metrics.accuracy ?? metrics.r2
            if (acc != null && (bestAccuracy === null || acc > bestAccuracy)) {
              bestAccuracy = acc
            }
          } catch {}
        }

        setStats({
          datasets: datasets.length,
          models: models.length,
          runs: runs.length,
          bestAccuracy,
        })
        setRecentRuns(runs.slice(0, 10))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const statCards = [
    { label: '資料集', value: stats?.datasets ?? 0, icon: Database, color: 'text-blue-500', href: '/datasets' },
    { label: '可用模型', value: stats?.models ?? 0, icon: BrainCircuit, color: 'text-purple-500', href: '/models' },
    { label: '訓練次數', value: stats?.runs ?? 0, icon: FlaskConical, color: 'text-orange-500', href: '/training' },
    {
      label: '最佳指標',
      value: stats?.bestAccuracy != null ? formatNumber(stats.bestAccuracy, 4) : '—',
      icon: TrendingUp,
      color: 'text-green-500',
      href: '/training',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <Card
            key={s.label}
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate(s.href)}
          >
            <CardContent className="pt-5">
              {loading ? (
                <Skeleton className="h-12 w-full" />
              ) : (
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg bg-muted ${s.color}`}>
                    <s.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{s.value}</p>
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick actions */}
      <div className="flex gap-3">
        <Button onClick={() => navigate('/datasets')} className="gap-2">
          <Plus className="h-4 w-4" />
          上傳資料集
        </Button>
        <Button variant="outline" onClick={() => navigate('/training')} className="gap-2">
          <FlaskConical className="h-4 w-4" />
          開始訓練
        </Button>
      </div>

      {/* Recent runs */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>最近訓練紀錄</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => navigate('/training')} className="gap-1">
            查看全部 <ArrowRight className="h-3 w-3" />
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : recentRuns.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              尚無訓練紀錄。請先上傳資料集並開始訓練。
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="text-left py-2 pr-4 font-medium">名稱</th>
                    <th className="text-left py-2 pr-4 font-medium">任務類型</th>
                    <th className="text-left py-2 pr-4 font-medium">狀態</th>
                    <th className="text-left py-2 pr-4 font-medium">主要指標</th>
                    <th className="text-left py-2 pr-4 font-medium">時長</th>
                    <th className="text-left py-2 font-medium">建立時間</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRuns.map(run => {
                    let metric = '—'
                    try {
                      const m = JSON.parse(run.metrics)
                      const val = m.accuracy ?? m.r2
                      if (val != null) metric = formatNumber(val, 4)
                    } catch {}

                    return (
                      <tr
                        key={run.id}
                        className="border-b hover:bg-muted/50 cursor-pointer transition-colors"
                        onClick={() => navigate(`/training/${run.id}`)}
                      >
                        <td className="py-2.5 pr-4 font-medium">{run.name}</td>
                        <td className="py-2.5 pr-4">
                          <Badge variant={run.task_type === 'classification' ? 'info' : 'warning'}>
                            {TASK_TYPE_LABELS[run.task_type] ?? run.task_type}
                          </Badge>
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className={STATUS_COLORS[run.status] ?? ''}>
                            {run.status}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4">{metric}</td>
                        <td className="py-2.5 pr-4">{formatDuration(run.training_duration_sec)}</td>
                        <td className="py-2.5 text-muted-foreground">{formatDate(run.created_at)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
