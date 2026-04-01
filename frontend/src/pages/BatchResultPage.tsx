import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Trophy, Download, Loader2, CheckCircle, XCircle, FileText } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { trainingApi } from '@/api/training'
import { modelsApi } from '@/api/models'
import { exportApi } from '@/api/export'
import { formatNumber, formatDuration } from '@/lib/utils'
import { TASK_TYPE_LABELS } from '@/lib/constants'
import type { TrainingRun } from '@/types/training'
import type { MLModel } from '@/types/model'
import { toast } from 'sonner'

const CHART_COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#14b8a6', '#f97316', '#6366f1']

interface ParsedRun extends TrainingRun {
  parsedMetrics: Record<string, number>
  primaryMetric: number | null
  modelName: string
}

function getPrimaryKey(taskType: string): string {
  return taskType === 'classification' ? 'accuracy' : 'r2'
}

function getMetricKeys(taskType: string): string[] {
  return taskType === 'classification'
    ? ['accuracy', 'precision', 'recall', 'f1', 'roc_auc', 'log_loss']
    : ['r2', 'rmse', 'mae', 'mse']
}

export function BatchResultPage() {
  const { batchId } = useParams<{ batchId: string }>()
  const navigate = useNavigate()
  const [runs, setRuns] = useState<TrainingRun[]>([])
  const [modelMap, setModelMap] = useState<Record<number, MLModel>>({})
  const [total, setTotal] = useState(0)
  const [completed, setCompleted] = useState(0)
  const [allDone, setAllDone] = useState(false)
  const [loading, setLoading] = useState(true)

  // Fetch models once
  useEffect(() => {
    modelsApi.list().then(ms => {
      const map: Record<number, MLModel> = {}
      for (const m of ms) map[m.id] = m
      setModelMap(map)
    })
  }, [])

  // Poll batch status
  useEffect(() => {
    if (!batchId) return
    let active = true

    const fetchBatch = async () => {
      try {
        const data = await trainingApi.getBatch(batchId)
        if (!active) return
        setRuns(data.runs)
        setTotal(data.total)
        setCompleted(data.completed)
        setAllDone(data.all_done)
        setLoading(false)
      } catch {
        setLoading(false)
      }
    }

    fetchBatch()
    const poll = setInterval(() => {
      if (allDone) { clearInterval(poll); return }
      fetchBatch()
    }, 2000)

    return () => { active = false; clearInterval(poll) }
  }, [batchId, allDone])

  // Parse runs into ranked list
  const taskType = runs[0]?.task_type ?? 'classification'
  const primaryKey = getPrimaryKey(taskType)
  const metricKeys = getMetricKeys(taskType)
  const isLowerBetter = (key: string) => ['log_loss', 'mse', 'rmse', 'mae'].includes(key)

  const parsed: ParsedRun[] = runs.map(r => {
    let parsedMetrics: Record<string, number> = {}
    try { parsedMetrics = JSON.parse(r.metrics) } catch {}
    return {
      ...r,
      parsedMetrics,
      primaryMetric: parsedMetrics[primaryKey] ?? null,
      modelName: modelMap[r.model_id]?.display_name ?? r.name,
    }
  })

  // Sort: completed first, then by primary metric (higher is better for most, lower for loss-based)
  const ranked = [...parsed]
    .filter(r => r.status === 'completed' && r.primaryMetric !== null)
    .sort((a, b) => {
      if (isLowerBetter(primaryKey)) return (a.primaryMetric ?? Infinity) - (b.primaryMetric ?? Infinity)
      return (b.primaryMetric ?? -Infinity) - (a.primaryMetric ?? -Infinity)
    })

  const bestRun = ranked[0] ?? null
  const pendingRuns = parsed.filter(r => r.status === 'pending' || r.status === 'running')
  const failedRuns = parsed.filter(r => r.status === 'failed')

  // Chart data for metric comparison
  const chartData = metricKeys.map(key => {
    const entry: Record<string, unknown> = { metric: key.replace(/_/g, ' ').toUpperCase() }
    ranked.slice(0, 10).forEach((r, i) => {
      entry[r.modelName] = r.parsedMetrics[key] ?? 0
    })
    return entry
  })

  // Bar chart: one metric, all models
  const primaryChartData = ranked.map((r, i) => ({
    name: r.modelName.length > 18 ? r.modelName.slice(0, 18) + '...' : r.modelName,
    value: r.primaryMetric ?? 0,
    color: CHART_COLORS[i % CHART_COLORS.length],
    isBest: i === 0,
  }))

  const handleExport = async (runId: number, fmt: string) => {
    try {
      if (fmt === 'onnx') await exportApi.exportOnnx(runId)
      window.open(exportApi.downloadUrl(runId, fmt), '_blank')
    } catch {
      toast.error('匯出失敗')
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/training')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold">批次訓練結果</h2>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant={taskType === 'classification' ? 'info' : 'warning'}>
                {TASK_TYPE_LABELS[taskType] ?? taskType}
              </Badge>
              <span className="text-sm text-muted-foreground">
                {completed}/{total} 完成
              </span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {ranked.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => window.open(`/api/export/batch/${batchId}/pdf`, '_blank')} className="gap-2">
              <FileText className="h-4 w-4" /> 下載 PDF 報告
            </Button>
          )}
          {bestRun && (
            <>
              <Button variant="outline" size="sm" onClick={() => handleExport(bestRun.id, 'joblib')} className="gap-2">
                <Download className="h-4 w-4" /> 匯出最佳 Joblib
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleExport(bestRun.id, 'onnx')} className="gap-2">
                <Download className="h-4 w-4" /> 匯出最佳 ONNX
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Progress bar */}
      {!allDone && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 text-primary animate-spin shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span>訓練進行中...</span>
                  <span className="text-muted-foreground">{completed} / {total}</span>
                </div>
                <Progress value={total > 0 ? (completed / total) * 100 : 0} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Best model highlight */}
      {bestRun && (
        <Card className="border-primary/50 bg-primary/5">
          <CardContent className="py-5">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/15">
                <Trophy className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-muted-foreground font-medium">最佳模型</p>
                <p className="text-lg font-bold">{bestRun.modelName}</p>
                <div className="flex gap-4 mt-1">
                  {metricKeys.slice(0, 4).map(key => (
                    <span key={key} className="text-xs text-muted-foreground">
                      {key.replace(/_/g, ' ')}: <span className="font-semibold text-foreground">{formatNumber(bestRun.parsedMetrics[key], 4)}</span>
                    </span>
                  ))}
                  <span className="text-xs text-muted-foreground">
                    時長: <span className="font-semibold text-foreground">{formatDuration(bestRun.training_duration_sec)}</span>
                  </span>
                </div>
              </div>
              <Button size="sm" onClick={() => navigate(`/training/${bestRun.id}`)}>
                查看詳情
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">排行榜（依 {primaryKey.replace(/_/g, ' ').toUpperCase()} 排序）</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 pr-3 font-medium w-8">#</th>
                  <th className="text-left py-2 pr-3 font-medium">模型</th>
                  <th className="text-left py-2 pr-3 font-medium">狀態</th>
                  {metricKeys.map(k => (
                    <th key={k} className={`text-right py-2 pr-3 font-medium ${k === primaryKey ? 'text-primary' : ''}`}>
                      {k.replace(/_/g, ' ')}
                    </th>
                  ))}
                  <th className="text-right py-2 font-medium">時長</th>
                  <th className="text-right py-2 pl-3"></th>
                </tr>
              </thead>
              <tbody>
                {/* Completed runs (ranked) */}
                {ranked.map((r, i) => (
                  <tr
                    key={r.id}
                    className={`border-b hover:bg-muted/30 cursor-pointer transition-colors ${i === 0 ? 'bg-primary/5' : ''}`}
                    onClick={() => navigate(`/training/${r.id}`)}
                  >
                    <td className="py-2.5 pr-3">
                      {i === 0 ? <Trophy className="h-4 w-4 text-primary" /> : <span className="text-muted-foreground">{i + 1}</span>}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">{r.modelName}</td>
                    <td className="py-2.5 pr-3">
                      <span className="flex items-center gap-1 text-green-500">
                        <CheckCircle className="h-3.5 w-3.5" /> completed
                      </span>
                    </td>
                    {metricKeys.map(k => (
                      <td key={k} className={`py-2.5 pr-3 text-right tabular-nums ${k === primaryKey ? 'font-semibold' : ''}`}>
                        {formatNumber(r.parsedMetrics[k], 4)}
                      </td>
                    ))}
                    <td className="py-2.5 text-right text-muted-foreground">{formatDuration(r.training_duration_sec)}</td>
                    <td className="py-2.5 pl-3 text-right">
                      <Button variant="ghost" size="sm" className="text-xs h-7" onClick={e => { e.stopPropagation(); navigate(`/training/${r.id}`) }}>
                        詳情
                      </Button>
                    </td>
                  </tr>
                ))}
                {/* Pending/running runs */}
                {pendingRuns.map(r => (
                  <tr key={r.id} className="border-b opacity-60">
                    <td className="py-2.5 pr-3"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></td>
                    <td className="py-2.5 pr-3">{r.modelName}</td>
                    <td className="py-2.5 pr-3 text-blue-500" colSpan={metricKeys.length + 2}>
                      {r.status === 'running' ? '訓練中...' : '等待中...'}
                    </td>
                  </tr>
                ))}
                {/* Failed runs */}
                {failedRuns.map(r => (
                  <tr key={r.id} className="border-b opacity-60">
                    <td className="py-2.5 pr-3"><XCircle className="h-4 w-4 text-destructive" /></td>
                    <td className="py-2.5 pr-3">{r.modelName}</td>
                    <td className="py-2.5 pr-3 text-destructive" colSpan={metricKeys.length + 2}>
                      失敗: {r.error_message || '未知錯誤'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Primary metric comparison chart */}
      {primaryChartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{primaryKey.replace(/_/g, ' ').toUpperCase()} 比較</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={Math.max(200, primaryChartData.length * 36)}>
              <BarChart data={primaryChartData} layout="vertical" margin={{ top: 5, right: 30, bottom: 5, left: 120 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis type="number" domain={taskType === 'classification' ? [0, 1] : ['auto', 'auto']} />
                <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatNumber(v as number, 4)} />
                <Bar dataKey="value" name={primaryKey}>
                  {primaryChartData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} opacity={entry.isBest ? 1 : 0.7} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
