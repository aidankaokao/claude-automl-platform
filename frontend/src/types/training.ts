export interface TrainingRun {
  id: number
  name: string
  dataset_id: number
  model_id: number
  pipeline_id: number | null
  target_column: string
  task_type: string
  hyperparameters: string
  split_strategy: string
  split_params: string
  batch_id: string
  status: 'pending' | 'running' | 'completed' | 'failed'
  metrics: string
  confusion_matrix: string
  roc_curve_data: string
  learning_curve_data: string
  feature_importance: string
  residual_data: string
  model_artifact_path: string
  training_duration_sec: number
  error_message: string
  created_at: string
  updated_at: string
}

export interface TrainingRunCreate {
  name: string
  dataset_id: number
  model_id: number
  pipeline_id?: number | null
  target_column: string
  task_type: string
  hyperparameters: Record<string, unknown>
  split_strategy: string
  split_params: Record<string, unknown>
}

export interface ConfusionMatrixData {
  matrix: number[][]
  labels: string[]
}

export interface ROCCurveEntry {
  label: string
  fpr: number[]
  tpr: number[]
}

export interface ROCCurveData {
  curves: ROCCurveEntry[]
}

export interface LearningCurveData {
  train_sizes: number[]
  train_scores_mean: number[]
  train_scores_std: number[]
  val_scores_mean: number[]
  val_scores_std: number[]
  error?: string
}

export interface FeatureImportanceData {
  feature_names: string[]
  importances: number[]
  method: string
}

export interface ResidualData {
  y_true: number[]
  y_pred: number[]
}
