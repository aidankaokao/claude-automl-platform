export interface HyperparamDef {
  type: 'int' | 'float' | 'bool' | 'select' | 'int_or_null' | 'number' | 'str'
  default: unknown
  min?: number
  max?: number
  step?: number
  options?: string[]
  description: string
  ui: 'slider' | 'slider_with_null' | 'select' | 'switch' | 'number'
}

export interface MLModel {
  id: number
  name: string
  display_name: string
  task_type: string
  library: string
  class_path: string
  description: string
  is_custom: boolean
  hyperparameters: string  // JSON
  default_params: string   // JSON
  created_at: string
}
