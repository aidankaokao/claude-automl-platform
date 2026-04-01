import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Wrench, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { featuresApi } from '@/api/features'
import { datasetsApi } from '@/api/datasets'
import { formatDate } from '@/lib/utils'
import type { FeaturePipeline } from '@/types/feature'
import type { DatasetListItem } from '@/types/dataset'

export function FeaturesPage() {
  const navigate = useNavigate()
  const [pipelines, setPipelines] = useState<FeaturePipeline[]>([])
  const [datasets, setDatasets] = useState<DatasetListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDatasetId, setNewDatasetId] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [creating, setCreating] = useState(false)

  const load = async () => {
    const [ps, ds] = await Promise.all([featuresApi.listPipelines(), datasetsApi.list()])
    setPipelines(ps)
    setDatasets(ds)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const handleCreate = async () => {
    if (!newName || !newDatasetId) {
      toast.error('請填寫名稱與選擇資料集')
      return
    }
    setCreating(true)
    try {
      const p = await featuresApi.createPipeline({
        name: newName,
        dataset_id: Number(newDatasetId),
        description: newDesc,
        steps: [],
      })
      toast.success('Pipeline 已建立')
      setShowCreate(false)
      navigate(`/features/${p.id}`)
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('確定刪除此 Pipeline？')) return
    try {
      await featuresApi.deletePipeline(id)
      toast.success('已刪除')
      setPipelines(prev => prev.filter(p => p.id !== id))
    } catch {}
  }

  const getDatasetName = (id: number) => datasets.find(d => d.id === id)?.name ?? `Dataset #${id}`

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">特徵工程</h2>
          <p className="text-sm text-muted-foreground">{pipelines.length} 個 Pipeline</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          新建 Pipeline
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}
        </div>
      ) : pipelines.length === 0 ? (
        <Card>
          <CardContent className="py-20 text-center">
            <Wrench className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground">尚無特徵工程 Pipeline</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pipelines.map(p => {
            let stepCount = 0
            try { stepCount = JSON.parse(p.config).length } catch {}
            return (
              <Card
                key={p.id}
                className="cursor-pointer hover:shadow-md transition-shadow group"
                onClick={() => navigate(`/features/${p.id}`)}
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="truncate">{p.name}</CardTitle>
                      {p.description && <CardDescription className="mt-1">{p.description}</CardDescription>}
                    </div>
                    <button
                      className="shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 hover:text-destructive transition-all"
                      onClick={(e) => handleDelete(p.id, e)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-2 text-xs text-muted-foreground">
                    <Badge variant="outline">{getDatasetName(p.dataset_id)}</Badge>
                    <Badge variant="secondary">{stepCount} 步驟</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">{formatDate(p.updated_at)}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>新建特徵工程 Pipeline</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Pipeline 名稱 *</Label>
              <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="輸入名稱..." />
            </div>
            <div className="space-y-2">
              <Label>選擇資料集 *</Label>
              <Select value={newDatasetId} onValueChange={setNewDatasetId}>
                <SelectTrigger>
                  <SelectValue placeholder="選擇資料集..." />
                </SelectTrigger>
                <SelectContent>
                  {datasets.map(d => (
                    <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>描述（選填）</Label>
              <Input value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="輸入描述..." />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>取消</Button>
              <Button onClick={handleCreate} disabled={creating}>
                {creating ? '建立中...' : '建立並編輯'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
