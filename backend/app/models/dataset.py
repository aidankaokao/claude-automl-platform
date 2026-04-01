from datetime import datetime
from sqlmodel import Field, SQLModel


class Dataset(SQLModel, table=True):
    __tablename__ = "dataset"

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    description: str = Field(default="")
    file_path: str = Field(default="")
    row_count: int = Field(default=0)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class DatasetColumn(SQLModel, table=True):
    __tablename__ = "dataset_column"

    id: int | None = Field(default=None, primary_key=True)
    dataset_id: int = Field(foreign_key="dataset.id", index=True)
    name: str
    alias: str = Field(default="")
    description: str = Field(default="")
    dtype: str = Field(default="object")
    inferred_role: str = Field(default="")  # numeric | categorical | datetime | text | id
    null_count: int = Field(default=0)
    unique_count: int = Field(default=0)
    sample_values: str = Field(default="[]")  # JSON array
    col_index: int = Field(default=0)
