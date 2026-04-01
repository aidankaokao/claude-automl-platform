import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Database, Rows3, Columns3, Trash2, Upload } from 'lucide-react'
import { useDropzone } from 'react-dropzone'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { datasetsApi } from '@/api/datasets'
import { formatDate } from '@/lib/utils'
import type { DatasetListItem } from '@/types/dataset'

export function DatasetsPage() {
  const navigate = useNavigate()
  const [datasets, setDatasets] = useState<DatasetListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const loadDatasets = async () => {
    try {
      const data = await datasetsApi.list()
      setDatasets(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadDatasets() }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'text/csv': ['.csv'] },
    maxFiles: 1,
    onDrop: (files) => {
      if (files[0]) {
        setUploadFile(files[0])
        if (!name) setName(files[0].name.replace('.csv', ''))
      }
    },
  })

  const handleUpload = async () => {
    if (!uploadFile || !name.trim()) {
      toast.error('請選擇檔案並輸入名稱')
      return
    }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', uploadFile)
      fd.append('name', name.trim())
      fd.append('description', description)
      await datasetsApi.upload(fd)
      toast.success('資料集上傳成功')
      setShowUpload(false)
      setUploadFile(null)
      setName('')
      setDescription('')
      loadDatasets()
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('確定刪除此資料集？')) return
    try {
      await datasetsApi.delete(id)
      toast.success('已刪除')
      setDatasets(prev => prev.filter(d => d.id !== id))
    } catch {}
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">資料集</h2>
          <p className="text-sm text-muted-foreground">{datasets.length} 個資料集</p>
        </div>
        <Button onClick={() => setShowUpload(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          上傳資料集
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      ) : datasets.length === 0 ? (
        <Card>
          <CardContent className="py-20 text-center">
            <Database className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground">尚無資料集，點擊「上傳資料集」開始</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {datasets.map(ds => (
            <Card
              key={ds.id}
              className="cursor-pointer hover:shadow-md transition-shadow group"
              onClick={() => navigate(`/datasets/${ds.id}`)}
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate text-sm">{ds.name}</CardTitle>
                    {ds.description && (
                      <CardDescription className="mt-1 line-clamp-2">{ds.description}</CardDescription>
                    )}
                  </div>
                  <button
                    className="shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 hover:text-destructive transition-all"
                    onClick={(e) => handleDelete(ds.id, e)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Rows3 className="h-3.5 w-3.5" />
                    {ds.row_count.toLocaleString()} rows
                  </span>
                  <span className="flex items-center gap-1">
                    <Columns3 className="h-3.5 w-3.5" />
                    {ds.column_count} cols
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">{formatDate(ds.created_at)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={showUpload} onOpenChange={setShowUpload}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>上傳資料集</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Dropzone */}
            <div
              {...getRootProps()}
              className={`
                border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
                ${isDragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}
                ${uploadFile ? 'bg-green-500/5 border-green-500' : ''}
              `}
            >
              <input {...getInputProps()} />
              <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              {uploadFile ? (
                <p className="text-sm font-medium text-green-600 dark:text-green-400">{uploadFile.name}</p>
              ) : isDragActive ? (
                <p className="text-sm text-primary">放開以上傳</p>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">拖曳 CSV 檔案至此</p>
                  <p className="text-xs text-muted-foreground mt-1">或點擊選擇檔案</p>
                </>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="ds-name">資料集名稱 *</Label>
              <Input
                id="ds-name"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="輸入名稱..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ds-desc">描述（選填）</Label>
              <Input
                id="ds-desc"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="輸入描述..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowUpload(false)}>取消</Button>
              <Button onClick={handleUpload} disabled={!uploadFile || !name.trim() || uploading}>
                {uploading ? '上傳中...' : '上傳'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
