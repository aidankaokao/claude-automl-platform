export const TASK_TYPES = ['classification', 'regression'] as const
export type TaskType = typeof TASK_TYPES[number]

export const SPLIT_STRATEGIES = [
  { value: 'holdout', label: 'Hold-out (Train/Test Split)' },
  { value: 'kfold', label: 'K-Fold Cross Validation' },
  { value: 'stratified_kfold', label: 'Stratified K-Fold (Classification)' },
] as const

export const TASK_TYPE_LABELS: Record<string, string> = {
  classification: '分類',
  regression: '回歸',
}

export const LIBRARY_LABELS: Record<string, string> = {
  sklearn: 'scikit-learn',
  xgboost: 'XGBoost',
  lightgbm: 'LightGBM',
  custom: '自訂',
}

export const ROLE_LABELS: Record<string, string> = {
  numeric: '數值',
  categorical: '類別',
  datetime: '日期時間',
  text: '文字',
  id: '識別碼',
}

export const DTYPE_LABELS: Record<string, string> = {
  int64: 'Integer',
  float64: 'Float',
  object: 'String',
  bool: 'Boolean',
  datetime64: 'DateTime',
}

export const STATUS_COLORS: Record<string, string> = {
  pending: 'text-yellow-500',
  running: 'text-blue-500',
  completed: 'text-green-500',
  failed: 'text-red-500',
}
