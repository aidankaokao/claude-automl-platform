export interface DatasetColumn {
  id: number
  name: string
  alias: string
  description: string
  dtype: string
  inferred_role: string
  null_count: number
  unique_count: number
  sample_values: string
  col_index: number
}

export interface Dataset {
  id: number
  name: string
  description: string
  row_count: number
  created_at: string
  updated_at: string
  columns: DatasetColumn[]
}

export interface DatasetListItem {
  id: number
  name: string
  description: string
  row_count: number
  column_count: number
  created_at: string
  updated_at: string
}

export interface DataPreviewResponse {
  data: Record<string, unknown>[]
  total: number
  page: number
  per_page: number
}

export interface ColumnStats {
  name: string
  dtype: string
  null_count: number
  unique_count: number
  total_count: number
  min?: number
  max?: number
  mean?: number
  std?: number
  q25?: number
  median?: number
  q75?: number
  top_values?: Record<string, number>
}
