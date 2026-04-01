import client from './client'
import type { MLModel } from '@/types/model'

export const modelsApi = {
  list: (task_type?: string) =>
    client.get<MLModel[]>('/models', { params: task_type ? { task_type } : {} }).then(r => r.data),

  get: (id: number) =>
    client.get<MLModel>(`/models/${id}`).then(r => r.data),

  registerCustom: (formData: FormData) =>
    client.post<MLModel>('/models/custom', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data),

  deleteCustom: (id: number) =>
    client.delete(`/models/custom/${id}`).then(r => r.data),
}
