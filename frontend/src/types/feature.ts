export interface TransformParam {
  name: string
  type: string
  default: unknown
  options?: string[]
  min?: number
  max?: number
}

export interface TransformDef {
  key: string
  name: string
  applies_to: string[]
  description: string
  params: TransformParam[]
}

export interface FeatureStepConfig {
  column_name: string
  transform_key: string
  params: Record<string, unknown>
  step_order: number
}

export interface FeaturePipeline {
  id: number
  name: string
  dataset_id: number
  description: string
  config: string  // JSON
  created_at: string
  updated_at: string
}

export interface PipelinePreviewResult {
  before: Record<string, unknown>[]
  after: Record<string, unknown>[]
}
