import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, GripVertical, Plus, Trash2, Eye, Save } from 'lucide-react'
import { toast } from 'sonner'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { featuresApi } from '@/api/features'
import { datasetsApi } from '@/api/datasets'
import { ROLE_LABELS } from '@/lib/constants'
import type { FeaturePipeline, FeatureStepConfig, TransformDef } from '@/types/feature'
import type { Dataset } from '@/types/dataset'

interface StepRow {
  id: string
  column_name: string
  transform_key: string
  params: Record<string, unknown>
}

function SortableStep({
  step,
  transforms,
  onChangeTransform,
  onDelete,
}: {
  step: StepRow
  transforms: TransformDef[]
  onChangeTransform: (key: string) => void
  onDelete: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: step.id })
  const style = { transform: CSS.Transform.toString(transform), transition }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-2 p-3 rounded-lg border bg-background"
    >
      <button {...attributes} {...listeners} className="cursor-grab text-muted-foreground hover:text-foreground">
        <GripVertical className="h-4 w-4" />
      </button>
      <span className="text-sm font-medium w-40 truncate">{step.column_name}</span>
      <div className="flex-1">
        <Select value={step.transform_key} onValueChange={onChangeTransform}>
          <SelectTrigger className="h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {transforms.map(t => (
              <SelectItem key={t.key} value={t.key}>{t.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <button onClick={onDelete} className="text-muted-foreground hover:text-destructive transition-colors">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  )
}

export function FeaturePipelineBuilderPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const pipelineId = Number(id)

  const [pipeline, setPipeline] = useState<FeaturePipeline | null>(null)
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [transforms, setTransforms] = useState<TransformDef[]>([])
  const [steps, setSteps] = useState<StepRow[]>([])
  const [preview, setPreview] = useState<{ before: unknown[]; after: unknown[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [previewing, setPreviewing] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  useEffect(() => {
    const load = async () => {
      const [p, txs] = await Promise.all([
        featuresApi.getPipeline(pipelineId),
        featuresApi.listTransforms(),
      ])
      setPipeline(p)
      setTransforms(txs)
      const ds = await datasetsApi.get(p.dataset_id)
      setDataset(ds)
      // Load existing steps
      try {
        const config: FeatureStepConfig[] = JSON.parse(p.config)
        setSteps(config.map((s, i) => ({
          id: `step-${i}`,
          column_name: s.column_name,
          transform_key: s.transform_key,
          params: s.params,
        })))
      } catch {}
      setLoading(false)
    }
    load()
  }, [pipelineId])

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setSteps(items => {
      const oldIdx = items.findIndex(s => s.id === active.id)
      const newIdx = items.findIndex(s => s.id === over.id)
      const next = [...items]
      next.splice(newIdx, 0, next.splice(oldIdx, 1)[0])
      return next
    })
  }

  const addColumn = (col: string) => {
    setSteps(prev => [
      ...prev,
      { id: `step-${Date.now()}`, column_name: col, transform_key: 'passthrough', params: {} },
    ])
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const stepsPayload: FeatureStepConfig[] = steps.map((s, i) => ({
        column_name: s.column_name,
        transform_key: s.transform_key,
        params: s.params,
        step_order: i,
      }))
      await featuresApi.updatePipeline(pipelineId, {
        steps: stepsPayload,
      })
      toast.success('Pipeline 已儲存')
    } finally {
      setSaving(false)
    }
  }

  const handlePreview = async () => {
    await handleSave()
    setPreviewing(true)
    try {
      const result = await featuresApi.previewPipeline(pipelineId)
      setPreview(result)
    } catch {} finally {
      setPreviewing(false)
    }
  }

  const configuredCols = new Set(steps.map(s => s.column_name))
  const availableCols = (dataset?.columns ?? []).filter(c => !configuredCols.has(c.name))

  if (loading) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full" /></div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/features')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold">{pipeline?.name}</h2>
            <p className="text-sm text-muted-foreground">資料集: {dataset?.name}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handlePreview} disabled={previewing} className="gap-2">
            <Eye className="h-4 w-4" />
            預覽轉換結果
          </Button>
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            <Save className="h-4 w-4" />
            {saving ? '儲存中...' : '儲存'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Left: Available columns */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">可用欄位</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {availableCols.length === 0 ? (
              <p className="text-xs text-muted-foreground">所有欄位已加入 Pipeline</p>
            ) : (
              availableCols.map(col => (
                <div
                  key={col.id}
                  className="flex items-center justify-between p-2 rounded hover:bg-muted cursor-pointer group"
                  onClick={() => addColumn(col.name)}
                >
                  <div className="min-w-0">
                    <p className="text-sm truncate">{col.alias || col.name}</p>
                    <Badge variant="outline" className="text-[10px] mt-0.5">
                      {ROLE_LABELS[col.inferred_role] ?? col.inferred_role}
                    </Badge>
                  </div>
                  <Plus className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 shrink-0 ml-2" />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Right: Pipeline steps */}
        <div className="col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Pipeline 步驟 ({steps.length})</p>
          </div>

          {steps.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground text-sm">
                從左側點擊欄位加入 Pipeline
              </CardContent>
            </Card>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={steps.map(s => s.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2">
                  {steps.map(step => (
                    <SortableStep
                      key={step.id}
                      step={step}
                      transforms={transforms.filter(t => {
                        const col = dataset?.columns.find(c => c.name === step.column_name)
                        if (!col) return true
                        return t.applies_to.includes(col.inferred_role) || t.applies_to.includes('any')
                      })}
                      onChangeTransform={key => setSteps(prev =>
                        prev.map(s => s.id === step.id ? { ...s, transform_key: key } : s)
                      )}
                      onDelete={() => setSteps(prev => prev.filter(s => s.id !== step.id))}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {/* Preview results */}
          {preview && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">轉換預覽</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2">轉換前</p>
                    <div className="overflow-x-auto text-xs">
                      <pre className="bg-muted p-2 rounded text-xs max-h-48 overflow-auto scrollbar-thin">
                        {JSON.stringify(preview.before[0], null, 2)}
                      </pre>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2">轉換後</p>
                    <div className="overflow-x-auto text-xs">
                      <pre className="bg-muted p-2 rounded text-xs max-h-48 overflow-auto scrollbar-thin">
                        {JSON.stringify(preview.after[0], null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
