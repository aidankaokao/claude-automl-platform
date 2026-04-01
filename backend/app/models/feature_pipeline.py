from datetime import datetime
from sqlmodel import Field, SQLModel


class FeaturePipeline(SQLModel, table=True):
    __tablename__ = "feature_pipeline"

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    dataset_id: int = Field(foreign_key="dataset.id", index=True)
    description: str = Field(default="")
    # JSON list of {column_name, transform_key, params, order}
    config: str = Field(default="[]")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class FeatureStep(SQLModel, table=True):
    __tablename__ = "feature_step"

    id: int | None = Field(default=None, primary_key=True)
    pipeline_id: int = Field(foreign_key="feature_pipeline.id", index=True)
    column_name: str
    transform_key: str
    params: str = Field(default="{}")  # JSON dict
    step_order: int = Field(default=0)
