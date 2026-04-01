import { useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Upload, Trash2, Pencil, Check, X } from 'lucide-react'
import { useDropzone } from 'react-dropzone'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { datasetsApi } from '@/api/datasets'
import { ROLE_LABELS, DTYPE_LABELS } from '@/lib/constants'
import { formatDate } from '@/lib/utils'
import type { Dataset, DatasetColumn, DataPreviewResponse } from '@/types/dataset'

export function DatasetDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const datasetId = Number(id)

  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [preview, setPreview] = useState<DataPreviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set())
  const [page, setPage] = useState(1)
  const [editingCol, setEditingCol] = useState<number | null>(null)
  const [colEdits, setColEdits] = useState<{ alias: string; description: string }>({ alias: '', description: '' })
  const [appending, setAppending] = useState(false)

  const load = useCallback(async () => {
    const [ds, prev] = await Promise.all([
      datasetsApi.get(datasetId),
      datasetsApi.preview(datasetId, page),
    ])
    setDataset(ds)
    setPreview(prev)
    setLoading(false)
  }, [datasetId, page])

  useEffect(() => { load() }, [load])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'text/csv': ['.csv'] },
    maxFiles: 1,
    onDrop: async (files) => {
      if (!files[0]) return
      setAppending(true)
      try {
        const fd = new FormData()
        fd.append('file', files[0])
        await datasetsApi.append(datasetId, fd)
        toast.success('資料已追加')
        load()
      } finally {
        setAppending(false)
      }
    },
  })

  const handleDeleteRows = async () => {
    if (selectedRows.size === 0) return
    if (!confirm(`確定刪除選中的 ${selectedRows.size} 筆資料？`)) return
    try {
      await datasetsApi.deleteRows(datasetId, Array.from(selectedRows))
      toast.success('已刪除')
      setSelectedRows(new Set())
      load()
    } catch {}
  }

  const startEditCol = (col: DatasetColumn) => {
    setEditingCol(col.id)
    setColEdits({ alias: col.alias, description: col.description })
  }

  const saveColEdit = async (colId: number) => {
    try {
      await datasetsApi.updateColumn(datasetId, colId, colEdits)
      toast.success('已更新')
      setEditingCol(null)
      load()
    } catch {}
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!dataset) return <p className="text-muted-foreground">資料集不存在</p>

  const rows = preview?.data ?? []
  const cols = Object.keys(rows[0] ?? {}).filter(c => c !== '__row_index__')

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/datasets')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h2 className="text-lg font-semibold">{dataset.name}</h2>
          <p className="text-sm text-muted-foreground">
            {dataset.row_count.toLocaleString()} 筆 · {dataset.columns.length} 欄 · 更新於 {formatDate(dataset.updated_at)}
          </p>
        </div>
      </div>

      <Tabs defaultValue="data">
        <TabsList>
          <TabsTrigger value="data">資料預覽</TabsTrigger>
          <TabsTrigger value="columns">欄位設定</TabsTrigger>
        </TabsList>

        {/* Data Preview Tab */}
        <TabsContent value="data" className="space-y-3">
          <div className="flex items-center gap-2">
            <div
              {...getRootProps()}
              className={`flex items-center gap-2 px-3 py-2 rounded-md border text-sm cursor-pointer transition-colors
                ${isDragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
            >
              <input {...getInputProps()} />
              <Upload className="h-4 w-4" />
              {appending ? '追加中...' : '追加 CSV 資料'}
            </div>

            {selectedRows.size > 0 && (
              <Button variant="destructive" size="sm" onClick={handleDeleteRows} className="gap-2">
                <Trash2 className="h-4 w-4" />
                刪除 {selectedRows.size} 筆
              </Button>
            )}
          </div>

          <div className="rounded-lg border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 text-left">
                    <input
                      type="checkbox"
                      onChange={e => {
                        if (e.target.checked) {
                          const indices = rows.map(r => r.__row_index__ as number)
                          setSelectedRows(new Set(indices))
                        } else {
                          setSelectedRows(new Set())
                        }
                      }}
                      checked={selectedRows.size === rows.length && rows.length > 0}
                    />
                  </th>
                  {cols.map(c => (
                    <th key={c} className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const rowIdx = row.__row_index__ as number
                  return (
                    <tr key={i} className={`border-t hover:bg-muted/30 ${selectedRows.has(rowIdx) ? 'bg-primary/5' : ''}`}>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={selectedRows.has(rowIdx)}
                          onChange={e => {
                            const next = new Set(selectedRows)
                            if (e.target.checked) next.add(rowIdx)
                            else next.delete(rowIdx)
                            setSelectedRows(next)
                          }}
                        />
                      </td>
                      {cols.map(c => (
                        <td key={c} className="px-3 py-2 whitespace-nowrap text-muted-foreground max-w-xs truncate">
                          {String(row[c] ?? '')}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>共 {preview?.total ?? 0} 筆</span>
            <div className="flex gap-2">
              <Button
                variant="outline" size="sm"
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
              >上一頁</Button>
              <span className="px-3 py-1">第 {page} 頁</span>
              <Button
                variant="outline" size="sm"
                disabled={!preview || page * (preview.per_page) >= preview.total}
                onClick={() => setPage(p => p + 1)}
              >下一頁</Button>
            </div>
          </div>
        </TabsContent>

        {/* Columns Tab */}
        <TabsContent value="columns">
          <div className="rounded-lg border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">欄位名稱</th>
                  <th className="px-4 py-3 text-left font-medium">別名</th>
                  <th className="px-4 py-3 text-left font-medium">描述</th>
                  <th className="px-4 py-3 text-left font-medium">類型</th>
                  <th className="px-4 py-3 text-left font-medium">角色</th>
                  <th className="px-4 py-3 text-left font-medium">缺值/唯一</th>
                  <th className="px-4 py-3 text-left font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {dataset.columns.map(col => (
                  <tr key={col.id} className="border-t hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-medium">{col.name}</td>
                    <td className="px-4 py-2.5">
                      {editingCol === col.id ? (
                        <Input
                          value={colEdits.alias}
                          onChange={e => setColEdits(v => ({ ...v, alias: e.target.value }))}
                          className="h-7 text-xs"
                          placeholder="別名..."
                        />
                      ) : (
                        <span className="text-muted-foreground">{col.alias || '—'}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {editingCol === col.id ? (
                        <Input
                          value={colEdits.description}
                          onChange={e => setColEdits(v => ({ ...v, description: e.target.value }))}
                          className="h-7 text-xs"
                          placeholder="描述..."
                        />
                      ) : (
                        <span className="text-muted-foreground">{col.description || '—'}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline" className="text-xs">
                        {DTYPE_LABELS[col.dtype] ?? col.dtype}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={col.inferred_role === 'numeric' ? 'info' : col.inferred_role === 'categorical' ? 'success' : 'outline'}
                        className="text-xs"
                      >
                        {ROLE_LABELS[col.inferred_role] ?? col.inferred_role}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">
                      {col.null_count} / {col.unique_count}
                    </td>
                    <td className="px-4 py-2.5">
                      {editingCol === col.id ? (
                        <div className="flex gap-1">
                          <button onClick={() => saveColEdit(col.id)} className="p-1 rounded hover:bg-green-500/10 text-green-600">
                            <Check className="h-4 w-4" />
                          </button>
                          <button onClick={() => setEditingCol(null)} className="p-1 rounded hover:bg-muted">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button onClick={() => startEditCol(col)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
