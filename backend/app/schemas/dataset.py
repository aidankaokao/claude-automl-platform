from datetime import datetime
from pydantic import BaseModel


class DatasetColumnRead(BaseModel):
    id: int
    name: str
    alias: str
    description: str
    dtype: str
    inferred_role: str
    null_count: int
    unique_count: int
    sample_values: str
    col_index: int


class DatasetColumnUpdate(BaseModel):
    alias: str | None = None
    description: str | None = None


class DatasetRead(BaseModel):
    id: int
    name: str
    description: str
    row_count: int
    created_at: datetime
    updated_at: datetime
    columns: list[DatasetColumnRead] = []


class DatasetCreate(BaseModel):
    name: str
    description: str = ""


class DatasetUpdate(BaseModel):
    name: str | None = None
    description: str | None = None


class DatasetListItem(BaseModel):
    id: int
    name: str
    description: str
    row_count: int
    column_count: int
    created_at: datetime
    updated_at: datetime


class DeleteRowsRequest(BaseModel):
    row_indices: list[int]


class PaginatedResponse(BaseModel):
    data: list
    total: int
    page: int
    per_page: int
