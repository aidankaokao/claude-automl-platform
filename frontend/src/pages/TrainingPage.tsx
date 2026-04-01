import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FlaskConical, Plus, ArrowRight, CheckCircle, XCircle, Clock, Loader2, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { trainingApi } from '@/api/training'
import { datasetsApi } from '@/api/datasets'
import { modelsApi } from '@/api/models'
import { featuresApi } from '@/api/features'
import { formatDate, formatNumber } from '@/lib/utils'
import { TASK_TYPE_LABELS } from '@/lib/constants'
import type { DatasetListItem, DatasetColumn } from '@/types/dataset'
import type { MLModel } from '@/types/model'
import type { FeaturePipeline } from '@/types/feature'

interface BatchSummary {
  batch_id: string
  name: string
  task_type: string
  total: number
  completed: number
  all_done: boolean
  best_metric: number | null
  primary_key: string
  created_at: string
}

export function TrainingPage() {
  const navigate = useNavigate()

  const [batches, setBatches] = useState<BatchSummary[]>([])
  const [loading, setLoading] = useState(true)

  // Batch training dialog state
  const [showDialog, setShowDialog] = useState(false)
  const [dialogStep, setDialogStep] = useState(1)
  const [namePrefix, setNamePrefix] = useState('')
  const [datasetId, setDatasetId] = useState('')
  const [targetColumn, setTargetColumn] = useState('')
  const [taskType, setTaskType] = useState('classification')
  const [pipelineId, setPipelineId] = useState('none')
  const [splitStrategy, setSplitStrategy] = useState('holdout')
  const [testSize, setTestSize] = useState(0.2)
  const [nSplits, setNSplits] = useState(5)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [submitting, setSubmitting] = useState(false)

  // Options loaded when dialog opens
  const [datasets, setDatasets] = useState<DatasetListItem[]>([])
  const [datasetColumns, setDatasetColumns] = useState<DatasetColumn[]>([])
  const [models, setModels] = useState<MLModel[]>([])
  const [pipelines, setPipelines] = useState<FeaturePipeline[]>([])

  const loadBatches = async () => {
    try {
      const data = await trainingApi.listBatches()
      setBatches(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadBatches() }, [])

  // Poll while any batch is still running
  useEffect(() => {
    const hasActive = batches.some(b => !b.all_done)
    if (!hasActive) return
    const poll = setInterval(loadBatches, 3000)
    return () => clearInterval(poll)
  }, [batches])

  // Load datasets + models when dialog opens
  useEffect(() => {
    if (showDialog) {
      Promise.all([datasetsApi.list(), modelsApi.list()]).then(([ds, ms]) => {
        setDatasets(ds)
        setModels(ms)
      })
    }
  }, [showDialog])

  // Load columns + pipelines when dataset changes
  useEffect(() => {
    if (datasetId) {
      datasetsApi.get(Number(datasetId)).then(ds => setDatasetColumns(ds.columns))
      featuresApi.listPipelines(Number(datasetId)).then(setPipelines)
    }
  }, [datasetId])

  const filteredModels = models.filter(m => m.task_type === taskType)

  const handleSubmit = async () => {
    if (!namePrefix || !datasetId || !targetColumn || selectedIds.size === 0) {
      toast.error('請填寫所有必填欄位並至少選擇一個模型')
      return
    }
    setSubmitting(true)
    try {
      const selected = models.filter(m => selectedIds.has(m.id))
      const runs = selected.map(m => {
        let defaults: Record<string, unknown> = {}
        try { defaults = JSON.parse(m.default_params) } catch {}
        return { model_id: m.id, name: `${namePrefix} — ${m.display_name}`, hyperparameters: defaults }
      })
      const result = await trainingApi.createBatch({
        dataset_id: Number(datasetId),
        target_column: targetColumn,
        task_type: taskType,
        pipeline_id: pipelineId !== 'none' ? Number(pipelineId) : null,
        split_strategy: splitStrategy,
        split_params: splitStrategy === 'holdout' ? { test_size: testSize } : { n_splits: nSplits },
        runs,
      })
      toast.success(`已建立 ${result.count} 個訓練任務`)
      resetDialog()
      navigate(`/training/batch/${result.batch_id}`)
    } catch {
      toast.error('建立訓練失敗')
    } finally {
      setSubmitting(false)
    }
  }

  const resetDialog = () => {
    setShowDialog(false)
    setDialogStep(1)
    setNamePrefix('')
    setDatasetId('')
    setTargetColumn('')
    setTaskType('classification')
    setPipelineId('none')
    setSplitStrategy('holdout')
    setTestSize(0.2)
    setNSplits(5)
    setSelectedIds(new Set())
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">模型訓練</h2>
          <p className="text-sm text-muted-foreground">{batches.length} 次批次訓練</p>
        </div>
        <Button onClick={() => { setShowDialog(true); setDialogStep(1) }} className="gap-2">
          <Plus className="h-4 w-4" />
          新增訓練
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : batches.length === 0 ? (
        <Card>
          <CardContent className="py-20 text-center">
            <FlaskConical className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground">尚無訓練紀錄，點擊「新增訓練」開始</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {batches.map(batch => {
            const StatusIcon = batch.all_done ? CheckCircle : Loader2
            const statusColor = batch.all_done ? 'text-green-500' : 'text-blue-500'
            const hasFailedOnly = batch.all_done && batch.best_metric === null
            return (
              <Card
                key={batch.batch_id}
                className="cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => navigate(`/training/batch/${batch.batch_id}`)}
              >
                <CardContent className="py-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted shrink-0">
                      {batch.all_done && batch.best_metric !== null ? (
                        <Trophy className="h-5 w-5 text-primary" />
                      ) : batch.all_done ? (
                        <XCircle className="h-5 w-5 text-destructive" />
                      ) : (
                        <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium truncate">{batch.name}</p>
                        <Badge variant={batch.task_type === 'classification' ? 'info' : 'warning'} className="shrink-0">
                          {TASK_TYPE_LABELS[batch.task_type] ?? batch.task_type}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        <span className={`flex items-center gap-1 text-xs ${statusColor}`}>
                          <StatusIcon className={`h-3.5 w-3.5 ${!batch.all_done ? 'animate-spin' : ''}`} />
                          {batch.all_done ? '完成' : '進行中'}
                        </span>
                        <span className="text-xs text-muted-foreground">{batch.completed}/{batch.total} 模型</span>
                        {batch.best_metric !== null && (
                          <span className="text-xs text-muted-foreground">
                            最佳 {batch.primary_key}: <span className="font-semibold text-foreground">{formatNumber(batch.best_metric, 4)}</span>
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">{formatDate(batch.created_at)}</span>
                      </div>
                      {!batch.all_done && (
                        <Progress value={batch.total > 0 ? (batch.completed / batch.total) * 100 : 0} className="mt-2 h-1.5" />
                      )}
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Training Dialog */}
      <Dialog open={showDialog} onOpenChange={v => { if (!v) resetDialog(); else setShowDialog(true) }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>新增訓練</DialogTitle>
          </DialogHeader>

          {/* Step indicator */}
          <div className="flex items-center gap-2 text-xs">
            {['基本設定', '選擇模型', '確認送出'].map((label, i) => (
              <div key={i} className="flex items-center gap-1">
                <span className={`px-2 py-0.5 rounded-full font-medium ${i + 1 === dialogStep ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                  {i + 1}
                </span>
                <span className={i + 1 === dialogStep ? 'font-medium' : 'text-muted-foreground'}>{label}</span>
                {i < 2 && <ArrowRight className="h-3 w-3 text-muted-foreground" />}
              </div>
            ))}
          </div>

          <div className="space-y-4 mt-2">
            {/* Step 1: Basic config */}
            {dialogStep === 1 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>名稱前綴 * <span className="text-xs text-muted-foreground font-normal">（每個任務名稱為「前綴 — 模型名稱」）</span></Label>
                  <Input value={namePrefix} onChange={e => setNamePrefix(e.target.value)} placeholder="例：Churn v1" />
                </div>
                <div className="space-y-2">
                  <Label>選擇資料集 *</Label>
                  <Select value={datasetId} onValueChange={v => { setDatasetId(v); setTargetColumn('') }}>
                    <SelectTrigger><SelectValue placeholder="選擇資料集..." /></SelectTrigger>
                    <SelectContent>
                      {datasets.map(d => <SelectItem key={d.id} value={String(d.id)}>{d.name} ({d.row_count.toLocaleString()} rows)</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {datasetColumns.length > 0 && (
                  <div className="space-y-2">
                    <Label>目標欄位 *</Label>
                    <Select value={targetColumn} onValueChange={setTargetColumn}>
                      <SelectTrigger><SelectValue placeholder="選擇目標欄位..." /></SelectTrigger>
                      <SelectContent>
                        {datasetColumns.map(c => <SelectItem key={c.id} value={c.name}>{c.alias || c.name} ({c.dtype})</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>任務類型 *</Label>
                  <Select value={taskType} onValueChange={v => { setTaskType(v); setSelectedIds(new Set()) }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="classification">分類 (Classification)</SelectItem>
                      <SelectItem value="regression">回歸 (Regression)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>特徵工程 Pipeline（選填）</Label>
                  <Select value={pipelineId} onValueChange={setPipelineId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">不使用 Pipeline</SelectItem>
                      {pipelines.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 pt-2 border-t">
                  <Label>切割策略</Label>
                  <Select value={splitStrategy} onValueChange={setSplitStrategy}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="holdout">Hold-out</SelectItem>
                      <SelectItem value="kfold">K-Fold</SelectItem>
                      <SelectItem value="stratified_kfold">Stratified K-Fold</SelectItem>
                    </SelectContent>
                  </Select>
                  {splitStrategy === 'holdout' ? (
                    <div className="space-y-1">
                      <Label className="text-xs">測試集比例: {Math.round(testSize * 100)}%</Label>
                      <input type="range" min={0.1} max={0.5} step={0.05} value={testSize}
                        onChange={e => setTestSize(parseFloat(e.target.value))}
                        className="w-full h-1.5 accent-primary" />
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <Label className="text-xs">K 值: {nSplits}</Label>
                      <input type="range" min={2} max={20} step={1} value={nSplits}
                        onChange={e => setNSplits(parseInt(e.target.value))}
                        className="w-full h-1.5 accent-primary" />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 2: Select models */}
            {dialogStep === 2 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>選擇模型 * <span className="text-xs text-muted-foreground font-normal">可選一個或多個，使用預設超參數</span></Label>
                  <div className="flex gap-2 text-xs">
                    <button className="text-primary hover:underline" onClick={() => setSelectedIds(new Set(filteredModels.map(m => m.id)))}>全選</button>
                    <span className="text-muted-foreground">·</span>
                    <button className="text-primary hover:underline" onClick={() => setSelectedIds(new Set())}>清除</button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1 scrollbar-thin">
                  {filteredModels.map(m => {
                    const checked = selectedIds.has(m.id)
                    return (
                      <div
                        key={m.id}
                        onClick={() => setSelectedIds(prev => {
                          const next = new Set(prev)
                          checked ? next.delete(m.id) : next.add(m.id)
                          return next
                        })}
                        className={`flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors text-sm ${
                          checked ? 'border-primary bg-primary/5' : 'hover:border-primary/50 hover:bg-muted/30'
                        }`}
                      >
                        <div className={`h-4 w-4 rounded shrink-0 border-2 flex items-center justify-center ${checked ? 'bg-primary border-primary' : 'border-muted-foreground'}`}>
                          {checked && <span className="text-primary-foreground text-[10px] font-bold">✓</span>}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium truncate">{m.display_name}</p>
                          <p className="text-xs text-muted-foreground">{m.library}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
                {selectedIds.size > 0 && (
                  <p className="text-sm text-muted-foreground">已選 {selectedIds.size} 個模型</p>
                )}
              </div>
            )}

            {/* Step 3: Confirm */}
            {dialogStep === 3 && (
              <div className="space-y-4">
                <div className="rounded-lg bg-muted/50 p-4 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">名稱前綴</span><span>{namePrefix}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">資料集</span><span>{datasets.find(d => d.id === Number(datasetId))?.name}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">目標欄位</span><span>{targetColumn}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">任務類型</span><span>{taskType}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">切割策略</span><span>{splitStrategy}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">訓練任務數</span><span className="font-semibold text-primary">{selectedIds.size} 個</span></div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-medium">將建立以下訓練任務：</p>
                  <div className="space-y-1 max-h-40 overflow-y-auto scrollbar-thin">
                    {models.filter(m => selectedIds.has(m.id)).map(m => (
                      <div key={m.id} className="flex items-center gap-2 text-xs py-1 px-2 rounded bg-muted/40">
                        <span className="text-primary">·</span>
                        <span>{namePrefix} — {m.display_name}</span>
                        <Badge variant="secondary" className="ml-auto text-[10px] py-0">{m.library}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-between mt-4 pt-4 border-t">
            <Button variant="outline" onClick={() => dialogStep > 1 ? setDialogStep(s => s - 1) : resetDialog()}>
              {dialogStep > 1 ? '上一步' : '取消'}
            </Button>
            {dialogStep < 3 ? (
              <Button onClick={() => setDialogStep(s => s + 1)}>下一步</Button>
            ) : (
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? '建立中...' : `開始 ${selectedIds.size} 個訓練`}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
