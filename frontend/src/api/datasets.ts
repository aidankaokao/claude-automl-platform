import client from './client'
import type {
  Dataset,
  DatasetListItem,
  DataPreviewResponse,
  ColumnStats,
} from '@/types/dataset'

export const datasetsApi = {
  upload: (formData: FormData) =>
    client.post<Dataset>('/datasets', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data),

  list: () =>
    client.get<DatasetListItem[]>('/datasets').then(r => r.data),

  get: (id: number) =>
    client.get<Dataset>(`/datasets/${id}`).then(r => r.data),

  preview: (id: number, page = 1, per_page = 50) =>
    client.get<DataPreviewResponse>(`/datasets/${id}/preview`, {
      params: { page, per_page },
    }).then(r => r.data),

  update: (id: number, data: { name?: string; description?: string }) =>
    client.patch<Dataset>(`/datasets/${id}`, data).then(r => r.data),

  updateColumn: (datasetId: number, columnId: number, data: { alias?: string; description?: string }) =>
    client.patch(`/datasets/${datasetId}/columns/${columnId}`, data).then(r => r.data),

  append: (id: number, formData: FormData) =>
    client.post<Dataset>(`/datasets/${id}/append`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data),

  deleteRows: (id: number, rowIndices: number[]) =>
    client.delete<Dataset>(`/datasets/${id}/rows`, {
      data: { row_indices: rowIndices },
    }).then(r => r.data),

  delete: (id: number) =>
    client.delete(`/datasets/${id}`).then(r => r.data),

  stats: (id: number, col_name: string) =>
    client.get<ColumnStats>(`/datasets/${id}/stats`, { params: { col_name } }).then(r => r.data),
}
