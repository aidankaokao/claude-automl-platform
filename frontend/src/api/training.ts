import client from './client'
import type { TrainingRun, TrainingRunCreate } from '@/types/training'

export const trainingApi = {
  create: (data: TrainingRunCreate) =>
    client.post<TrainingRun>('/training/runs', data).then(r => r.data),

  list: (params?: { dataset_id?: number; model_id?: number; status?: string }) =>
    client.get<TrainingRun[]>('/training/runs', { params }).then(r => r.data),

  get: (id: number) =>
    client.get<TrainingRun>(`/training/runs/${id}`).then(r => r.data),

  delete: (id: number) =>
    client.delete(`/training/runs/${id}`).then(r => r.data),

  compare: (run_ids: number[]) =>
    client.post<{ runs: unknown[] }>('/training/runs/compare', { run_ids }).then(r => r.data),

  createBatch: (data: {
    dataset_id: number
    target_column: string
    task_type: string
    pipeline_id?: number | null
    split_strategy: string
    split_params: Record<string, unknown>
    runs: { model_id: number; name: string; hyperparameters: Record<string, unknown> }[]
  }) =>
    client.post<{ count: number; run_ids: number[]; batch_id: string }>('/training/runs/batch', data).then(r => r.data),

  listBatches: () =>
    client.get<{
      batch_id: string
      name: string
      task_type: string
      total: number
      completed: number
      all_done: boolean
      best_metric: number | null
      primary_key: string
      created_at: string
    }[]>('/training/runs/batches').then(r => r.data),

  getBatch: (batchId: string) =>
    client.get<{
      batch_id: string
      total: number
      completed: number
      all_done: boolean
      runs: TrainingRun[]
    }>(`/training/runs/batch/${batchId}`).then(r => r.data),
}
