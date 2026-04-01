import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Download, BarChart3, Loader2, XCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, ScatterChart, Scatter, Cell, Legend,
} from 'recharts'
import { trainingApi } from '@/api/training'
import { exportApi } from '@/api/export'
import { formatNumber, formatDuration, formatDate } from '@/lib/utils'
import { STATUS_COLORS, TASK_TYPE_LABELS } from '@/lib/constants'
import type { TrainingRun, ConfusionMatrixData, LearningCurveData, FeatureImportanceData, ROCCurveData, ResidualData } from '@/types/training'
import { toast } from 'sonner'

const COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6', '#06b6d4']

export function TrainingRunDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [run, setRun] = useState<TrainingRun | null>(null)
  const [loading, setLoading] = useState(true)
  const [elapsed, setElapsed] = useState(0)
  const startTimeRef = useRef<number>(Date.now())

  // Initial load
  useEffect(() => {
    trainingApi.get(Number(id)).then(r => { setRun(r); setLoading(false) })
  }, [id])

  // Poll when training is in progress
  useEffect(() => {
    if (!run || (run.status !== 'pending' && run.status !== 'running')) return

    startTimeRef.current = Date.now()
    const poll = setInterval(async () => {
      try {
        const updated = await trainingApi.get(Number(id))
        setRun(updated)
        if (updated.status === 'completed') {
          toast.success('訓練完成！')
          clearInterval(poll)
        } else if (updated.status === 'failed') {
          toast.error('訓練失敗')
          clearInterval(poll)
        }
      } catch {
        clearInterval(poll)
      }
    }, 2000)

    return () => clearInterval(poll)
  }, [run?.status, id])

  // Elapsed time counter while training
  useEffect(() => {
    if (!run || (run.status !== 'pending' && run.status !== 'running')) return
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000)), 500)
    return () => clearInterval(timer)
  }, [run?.status])

  if (loading) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full" /></div>
  if (!run) return <p className="text-muted-foreground">訓練紀錄不存在</p>

  const metrics = run.metrics ? JSON.parse(run.metrics) : {}
  const cm: ConfusionMatrixData | null = run.confusion_matrix ? JSON.parse(run.confusion_matrix) : null
  const lc: LearningCurveData | null = run.learning_curve_data ? JSON.parse(run.learning_curve_data) : null
  const fi: FeatureImportanceData | null = run.feature_importance ? JSON.parse(run.feature_importance) : null
  const roc: ROCCurveData | null = run.roc_curve_data ? JSON.parse(run.roc_curve_data) : null
  const residual: ResidualData | null = run.residual_data ? JSON.parse(run.residual_data) : null

  const handleDownload = async (fmt: string) => {
    try {
      if (fmt === 'onnx') await exportApi.exportOnnx(run.id)
      const url = exportApi.downloadUrl(run.id, fmt)
      window.open(url, '_blank')
    } catch {
      toast.error('匯出失敗')
    }
  }

  const handleDownloadModelCard = async () => {
    try {
      const { markdown } = await exportApi.getModelCard(run.id)
      const blob = new Blob([markdown], { type: 'text/markdown' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `model_card_run_${run.id}.md`
      a.click()
      URL.revokeObjectURL(url)
    } catch {}
  }

  // Learning curve data for Recharts
  const lcData = lc && !lc.error ? lc.train_sizes.map((size, i) => ({
    size,
    train: parseFloat(lc.train_scores_mean[i].toFixed(4)),
    val: parseFloat(lc.val_scores_mean[i].toFixed(4)),
  })) : []

  // Feature importance data
  const fiData = fi ? fi.feature_names.map((name, i) => ({
    name: name.length > 20 ? name.substring(0, 20) + '...' : name,
    importance: fi.importances[i],
  })) : []

  // ROC curve data
  const rocDatasets = roc ? roc.curves.map((c, i) => ({
    data: c.fpr.map((fpr, j) => ({ fpr, tpr: c.tpr[j] })),
    label: c.label,
    color: COLORS[i % COLORS.length],
  })) : []

  // Residual scatter data
  const residualData = residual ? residual.y_true.map((yt, i) => ({
    actual: yt,
    predicted: residual.y_pred[i],
  })) : []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/training')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold">{run.name}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-sm ${STATUS_COLORS[run.status]}`}>{run.status}</span>
              <Badge variant={run.task_type === 'classification' ? 'info' : 'warning'}>
                {TASK_TYPE_LABELS[run.task_type] ?? run.task_type}
              </Badge>
              <span className="text-xs text-muted-foreground">{formatDuration(run.training_duration_sec)}</span>
              <span className="text-xs text-muted-foreground">{formatDate(run.created_at)}</span>
            </div>
          </div>
        </div>

        {run.status === 'completed' && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => handleDownload('joblib')} className="gap-2">
              <Download className="h-4 w-4" />
              Joblib
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleDownload('onnx')} className="gap-2">
              <Download className="h-4 w-4" />
              ONNX
            </Button>
            <Button variant="outline" size="sm" onClick={handleDownloadModelCard} className="gap-2">
              <Download className="h-4 w-4" />
              Model Card
            </Button>
            {run.batch_id && (
              <Button
                variant="outline" size="sm"
                onClick={() => navigate(`/training/batch/${run.batch_id}`)}
                className="gap-2"
              >
                <BarChart3 className="h-4 w-4" />
                批次結果
              </Button>
            )}
          </div>
        )}
      </div>

      {(run.status === 'pending' || run.status === 'running') && (
        <Card>
          <CardContent className="py-16 flex flex-col items-center gap-4">
            <div className="relative">
              <div className="h-16 w-16 rounded-full border-4 border-primary/20" />
              <Loader2 className="h-16 w-16 text-primary animate-spin absolute inset-0" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-lg">
                {run.status === 'pending' ? '準備中...' : '訓練進行中...'}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                已過 {elapsed} 秒，每 2 秒自動更新狀態
              </p>
            </div>
            <div className="flex gap-6 text-sm text-muted-foreground">
              <span>資料集 ID：{run.dataset_id}</span>
              <span>模型 ID：{run.model_id}</span>
              <span>策略：{run.split_strategy}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {run.status === 'failed' && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="pt-5">
            <p className="text-sm text-destructive">錯誤: {run.error_message}</p>
          </CardContent>
        </Card>
      )}

      {run.status === 'completed' && (
        <>
          {/* Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {Object.entries(metrics).map(([key, val]) => (
              <Card key={key}>
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</p>
                  <p className="text-xl font-bold mt-1">{formatNumber(val as number, 4)}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Tabs defaultValue={run.task_type === 'classification' ? 'confusion' : 'residual'}>
            <TabsList className="flex-wrap h-auto gap-1">
              {run.task_type === 'classification' && (
                <>
                  <TabsTrigger value="confusion">混淆矩陣</TabsTrigger>
                  {roc && <TabsTrigger value="roc">ROC 曲線</TabsTrigger>}
                </>
              )}
              {run.task_type === 'regression' && residual && (
                <TabsTrigger value="residual">殘差分析</TabsTrigger>
              )}
              {lc && !lc.error && <TabsTrigger value="learning">學習曲線</TabsTrigger>}
              {fi && fi.feature_names.length > 0 && <TabsTrigger value="importance">特徵重要性</TabsTrigger>}
            </TabsList>

            {/* Confusion Matrix */}
            {cm && (
              <TabsContent value="confusion">
                <Card>
                  <CardHeader><CardTitle className="text-sm">混淆矩陣</CardTitle></CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="text-sm">
                        <thead>
                          <tr>
                            <th className="p-2 text-muted-foreground text-xs">預測 →<br />實際 ↓</th>
                            {cm.labels.map(l => <th key={l} className="p-2 text-xs font-medium">{l}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {cm.matrix.map((row, i) => {
                            const rowSum = row.reduce((a, b) => a + b, 0)
                            return (
                              <tr key={i}>
                                <td className="p-2 text-xs font-medium text-muted-foreground">{cm.labels[i]}</td>
                                {row.map((val, j) => {
                                  const intensity = rowSum > 0 ? val / rowSum : 0
                                  return (
                                    <td
                                      key={j}
                                      className="p-2 text-center min-w-[60px] rounded"
                                      style={{ backgroundColor: `hsl(221, 83%, ${95 - intensity * 50}%)`, color: intensity > 0.5 ? 'white' : 'inherit' }}
                                    >
                                      <div className="font-bold">{val}</div>
                                      <div className="text-xs opacity-80">{rowSum > 0 ? `${(intensity * 100).toFixed(0)}%` : ''}</div>
                                    </td>
                                  )
                                })}
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            {/* ROC Curve */}
            {roc && (
              <TabsContent value="roc">
                <Card>
                  <CardHeader><CardTitle className="text-sm">ROC 曲線</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="fpr" type="number" domain={[0, 1]} label={{ value: 'FPR', position: 'insideBottom', offset: -5 }} />
                        <YAxis domain={[0, 1]} label={{ value: 'TPR', angle: -90, position: 'insideLeft' }} />
                        <Tooltip formatter={(v) => formatNumber(v as number, 4)} />
                        <Legend />
                        {/* Reference diagonal */}
                        <Line
                          data={[{ fpr: 0, tpr: 0 }, { fpr: 1, tpr: 1 }]}
                          dataKey="tpr" dot={false} strokeDasharray="4 4"
                          stroke="hsl(var(--muted-foreground))" name="Random"
                        />
                        {rocDatasets.map(({ data, label, color }) => (
                          <Line
                            key={label}
                            data={data}
                            dataKey="tpr"
                            dot={false}
                            stroke={color}
                            name={label}
                            strokeWidth={2}
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            {/* Learning Curve */}
            {lc && !lc.error && (
              <TabsContent value="learning">
                <Card>
                  <CardHeader><CardTitle className="text-sm">學習曲線</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={lcData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="size" label={{ value: '訓練樣本數', position: 'insideBottom', offset: -5 }} />
                        <YAxis domain={['auto', 'auto']} />
                        <Tooltip formatter={(v) => formatNumber(v as number, 4)} />
                        <Legend />
                        <Line type="monotone" dataKey="train" stroke="#3b82f6" name="訓練分數" dot />
                        <Line type="monotone" dataKey="val" stroke="#22c55e" name="驗證分數" dot />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            {/* Feature Importance */}
            {fi && fi.feature_names.length > 0 && (
              <TabsContent value="importance">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">特徵重要性 ({fi.method})</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={Math.max(200, fiData.length * 24)}>
                      <BarChart data={fiData} layout="vertical" margin={{ top: 5, right: 20, bottom: 5, left: 120 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis type="number" />
                        <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => formatNumber(v as number, 6)} />
                        <Bar dataKey="importance" name="重要性" fill="#3b82f6" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            {/* Residual Plot */}
            {residual && (
              <TabsContent value="residual">
                <Card>
                  <CardHeader><CardTitle className="text-sm">預測 vs 實際</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <ScatterChart margin={{ top: 5, right: 20, bottom: 20, left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="actual" name="實際值" label={{ value: '實際值', position: 'insideBottom', offset: -10 }} />
                        <YAxis dataKey="predicted" name="預測值" label={{ value: '預測值', angle: -90, position: 'insideLeft' }} />
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                        <Scatter data={residualData} fill="#3b82f6" opacity={0.6} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </TabsContent>
            )}
          </Tabs>
        </>
      )}
    </div>
  )
}
