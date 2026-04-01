import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrainCircuit, Plus, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { modelsApi } from '@/api/models'
import { LIBRARY_LABELS, TASK_TYPE_LABELS } from '@/lib/constants'
import type { MLModel } from '@/types/model'
import { useDropzone } from 'react-dropzone'

const TASK_FILTER_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'classification', label: '分類' },
  { value: 'regression', label: '回歸' },
  { value: 'custom', label: '自訂' },
]

export function ModelsPage() {
  const navigate = useNavigate()
  const [models, setModels] = useState<MLModel[]>([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [showUpload, setShowUpload] = useState(false)

  // Custom model upload state
  const [customFile, setCustomFile] = useState<File | null>(null)
  const [customName, setCustomName] = useState('')
  const [customDisplayName, setCustomDisplayName] = useState('')
  const [customTaskType, setCustomTaskType] = useState('classification')
  const [customClassName, setCustomClassName] = useState('')
  const [customDesc, setCustomDesc] = useState('')
  const [uploading, setUploading] = useState(false)

  const loadModels = async () => {
    try {
      const data = await modelsApi.list()
      setModels(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadModels() }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'text/x-python': ['.py'], 'application/octet-stream': ['.py'] },
    maxFiles: 1,
    onDrop: (files) => files[0] && setCustomFile(files[0]),
  })

  const handleUploadCustom = async () => {
    if (!customFile || !customName || !customDisplayName || !customClassName) {
      toast.error('請填寫所有必填欄位')
      return
    }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', customFile)
      fd.append('name', customName)
      fd.append('display_name', customDisplayName)
      fd.append('task_type', customTaskType)
      fd.append('class_name', customClassName)
      fd.append('description', customDesc)
      await modelsApi.registerCustom(fd)
      toast.success('自訂模型已註冊')
      setShowUpload(false)
      loadModels()
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('確定刪除此自訂模型？')) return
    try {
      await modelsApi.deleteCustom(id)
      toast.success('已刪除')
      setModels(prev => prev.filter(m => m.id !== id))
    } catch {}
  }

  const filtered = models.filter(m => {
    if (filter === 'all') return true
    if (filter === 'custom') return m.is_custom
    return m.task_type === filter
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">模型庫</h2>
          <p className="text-sm text-muted-foreground">{models.length} 個模型</p>
        </div>
        <Button onClick={() => setShowUpload(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          上傳自訂模型
        </Button>
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {TASK_FILTER_OPTIONS.map(opt => (
          <button
            key={opt.value}
            onClick={() => setFilter(opt.value)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              filter === opt.value
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(m => (
            <Card
              key={m.id}
              className="cursor-pointer hover:shadow-md transition-shadow group"
              onClick={() => navigate(`/training?model_id=${m.id}`)}
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{m.display_name}</CardTitle>
                    <div className="flex gap-1.5 mt-1.5 flex-wrap">
                      <Badge variant={m.task_type === 'classification' ? 'info' : 'warning'}>
                        {TASK_TYPE_LABELS[m.task_type] ?? m.task_type}
                      </Badge>
                      <Badge variant="outline">{LIBRARY_LABELS[m.library] ?? m.library}</Badge>
                      {m.is_custom && <Badge variant="secondary">自訂</Badge>}
                    </div>
                  </div>
                  {m.is_custom && (
                    <button
                      className="shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 hover:text-destructive transition-all"
                      onClick={(e) => handleDelete(m.id, e)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <CardDescription className="line-clamp-2 text-xs">{m.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Custom Model Upload Dialog */}
      <Dialog open={showUpload} onOpenChange={setShowUpload}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>上傳自訂模型</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
                ${isDragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}
                ${customFile ? 'bg-green-500/5 border-green-500' : ''}`}
            >
              <input {...getInputProps()} />
              <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              {customFile ? (
                <p className="text-sm font-medium text-green-600 dark:text-green-400">{customFile.name}</p>
              ) : (
                <p className="text-sm text-muted-foreground">拖曳 .py 模型檔案至此</p>
              )}
            </div>

            <p className="text-xs text-muted-foreground bg-muted p-3 rounded-md">
              模型類別需繼承 sklearn 介面，實作 <code>fit(X, y)</code> 和 <code>predict(X)</code> 方法。
              建議繼承 <code>BaseEstimator</code> 和 <code>ClassifierMixin</code> / <code>RegressorMixin</code>。
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>模型 ID 名稱 *</Label>
                <Input value={customName} onChange={e => setCustomName(e.target.value)} placeholder="my_model" />
              </div>
              <div className="space-y-2">
                <Label>顯示名稱 *</Label>
                <Input value={customDisplayName} onChange={e => setCustomDisplayName(e.target.value)} placeholder="My Custom Model" />
              </div>
              <div className="space-y-2">
                <Label>任務類型 *</Label>
                <Select value={customTaskType} onValueChange={setCustomTaskType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="classification">分類</SelectItem>
                    <SelectItem value="regression">回歸</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Python 類別名稱 *</Label>
                <Input value={customClassName} onChange={e => setCustomClassName(e.target.value)} placeholder="MyModel" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>描述（選填）</Label>
              <Input value={customDesc} onChange={e => setCustomDesc(e.target.value)} placeholder="描述模型..." />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowUpload(false)}>取消</Button>
              <Button onClick={handleUploadCustom} disabled={uploading}>
                {uploading ? '上傳中...' : '上傳並註冊'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
