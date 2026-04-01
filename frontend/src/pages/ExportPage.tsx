import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, FileText, Package } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { trainingApi } from '@/api/training'
import { exportApi } from '@/api/export'
import { formatNumber, formatDuration } from '@/lib/utils'
import { TASK_TYPE_LABELS } from '@/lib/constants'
import type { TrainingRun } from '@/types/training'

export function ExportPage() {
  const navigate = useNavigate()
  const [runs, setRuns] = useState<TrainingRun[]>([])
  const [selectedRunId, setSelectedRunId] = useState('')
  const [selectedRun, setSelectedRun] = useState<TrainingRun | null>(null)
  const [modelCardMd, setModelCardMd] = useState('')
  const [loadingCard, setLoadingCard] = useState(false)
  const [exportingOnnx, setExportingOnnx] = useState(false)

  useEffect(() => {
    trainingApi.list({ status: 'completed' }).then(setRuns)
  }, [])

  useEffect(() => {
    if (selectedRunId) {
      const run = runs.find(r => r.id === Number(selectedRunId))
      setSelectedRun(run ?? null)
      setModelCardMd('')
    }
  }, [selectedRunId, runs])

  const handleGetModelCard = async () => {
    if (!selectedRun) return
    setLoadingCard(true)
    try {
      const { markdown } = await exportApi.getModelCard(selectedRun.id)
      setModelCardMd(markdown)
    } finally {
      setLoadingCard(false)
    }
  }

  const handleDownloadJoblib = () => {
    if (!selectedRun) return
    window.open(exportApi.downloadUrl(selectedRun.id, 'joblib'), '_blank')
  }

  const handleDownloadOnnx = async () => {
    if (!selectedRun) return
    setExportingOnnx(true)
    try {
      await exportApi.exportOnnx(selectedRun.id)
      window.open(exportApi.downloadUrl(selectedRun.id, 'onnx'), '_blank')
    } catch {
      toast.error('ONNX 轉換失敗，此模型可能不支援 ONNX 匯出')
    } finally {
      setExportingOnnx(false)
    }
  }

  const handleDownloadModelCard = async () => {
    const md = modelCardMd || await (async () => {
      const { markdown } = await exportApi.getModelCard(selectedRun!.id)
      return markdown
    })()
    const blob = new Blob([md], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `model_card_run_${selectedRun?.id}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const metrics = selectedRun?.metrics ? JSON.parse(selectedRun.metrics) : {}

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">模型匯出</h2>
        <p className="text-sm text-muted-foreground">選擇已完成的訓練，匯出可部署的模型</p>
      </div>

      <div className="space-y-2 max-w-md">
        <Label>選擇訓練紀錄</Label>
        <Select value={selectedRunId} onValueChange={setSelectedRunId}>
          <SelectTrigger>
            <SelectValue placeholder="選擇訓練紀錄..." />
          </SelectTrigger>
          <SelectContent>
            {runs.map(r => {
              let metric = ''
              try {
                const m = JSON.parse(r.metrics)
                const val = m.accuracy ?? m.r2
                if (val != null) metric = ` · ${formatNumber(val, 3)}`
              } catch {}
              return (
                <SelectItem key={r.id} value={String(r.id)}>
                  {r.name}{metric}
                </SelectItem>
              )
            })}
          </SelectContent>
        </Select>
      </div>

      {selectedRun && (
        <>
          {/* Run summary */}
          <Card>
            <CardHeader><CardTitle className="text-sm">訓練資訊</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">任務類型</p>
                  <Badge variant={selectedRun.task_type === 'classification' ? 'info' : 'warning'} className="mt-0.5">
                    {TASK_TYPE_LABELS[selectedRun.task_type] ?? selectedRun.task_type}
                  </Badge>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">訓練時長</p>
                  <p className="font-medium">{formatDuration(selectedRun.training_duration_sec)}</p>
                </div>
                {Object.entries(metrics).slice(0, 4).map(([k, v]) => (
                  <div key={k}>
                    <p className="text-muted-foreground text-xs capitalize">{k.replace(/_/g, ' ')}</p>
                    <p className="font-medium">{formatNumber(v as number, 4)}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Export options */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Package className="h-4 w-4 text-blue-500" />
                  Joblib (Pickle)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Python 原生格式，適合在 Python 環境直接載入使用。包含完整的 sklearn Pipeline。
                </p>
                <Button className="w-full" onClick={handleDownloadJoblib}>
                  <Download className="h-4 w-4 mr-2" />
                  下載 .joblib
                </Button>
                <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
{`import joblib
pipeline = joblib.load("model.joblib")
pred = pipeline.predict(X)`}
                </pre>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Package className="h-4 w-4 text-purple-500" />
                  ONNX
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  跨平台格式，可在 Python、C++、Java 等環境部署。部分模型可能不支援轉換。
                </p>
                <Button className="w-full" onClick={handleDownloadOnnx} disabled={exportingOnnx} variant="outline">
                  <Download className="h-4 w-4 mr-2" />
                  {exportingOnnx ? '轉換中...' : '下載 .onnx'}
                </Button>
                <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
{`import onnxruntime as rt
sess = rt.InferenceSession("model.onnx")
pred = sess.run(None, {"input": X})`}
                </pre>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <FileText className="h-4 w-4 text-green-500" />
                  Model Card
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Markdown 格式的模型文件，包含模型資訊、超參數、驗證指標與使用說明。
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={handleGetModelCard} disabled={loadingCard}>
                    {loadingCard ? '生成中...' : '預覽'}
                  </Button>
                  <Button className="flex-1" onClick={handleDownloadModelCard}>
                    <Download className="h-4 w-4 mr-2" />
                    下載
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Model card preview */}
          {modelCardMd && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Model Card 預覽</CardTitle></CardHeader>
              <CardContent>
                <pre className="text-xs bg-muted p-4 rounded overflow-auto max-h-96 scrollbar-thin whitespace-pre-wrap">
                  {modelCardMd}
                </pre>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
