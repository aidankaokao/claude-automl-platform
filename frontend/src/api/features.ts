import client from './client'
import type { FeaturePipeline, TransformDef, PipelinePreviewResult } from '@/types/feature'

export const featuresApi = {
  listTransforms: () =>
    client.get<TransformDef[]>('/features/transforms').then(r => r.data),

  createPipeline: (data: {
    name: string
    dataset_id: number
    description?: string
    steps: unknown[]
  }) => client.post<FeaturePipeline>('/features/pipelines', data).then(r => r.data),

  listPipelines: (dataset_id?: number) =>
    client.get<FeaturePipeline[]>('/features/pipelines', {
      params: dataset_id ? { dataset_id } : {},
    }).then(r => r.data),

  getPipeline: (id: number) =>
    client.get<FeaturePipeline>(`/features/pipelines/${id}`).then(r => r.data),

  updatePipeline: (id: number, data: unknown) =>
    client.put<FeaturePipeline>(`/features/pipelines/${id}`, data).then(r => r.data),

  deletePipeline: (id: number) =>
    client.delete(`/features/pipelines/${id}`).then(r => r.data),

  previewPipeline: (id: number, n_rows = 5) =>
    client.post<PipelinePreviewResult>(`/features/pipelines/${id}/preview`, null, {
      params: { n_rows },
    }).then(r => r.data),
}
