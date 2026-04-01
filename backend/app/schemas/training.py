from datetime import datetime
from pydantic import BaseModel


class TrainingRunCreate(BaseModel):
    name: str
    dataset_id: int
    model_id: int
    pipeline_id: int | None = None
    target_column: str
    task_type: str  # classification | regression
    hyperparameters: dict = {}
    split_strategy: str = "holdout"
    split_params: dict = {"test_size": 0.2}


class TrainingRunRead(BaseModel):
    id: int
    name: str
    dataset_id: int
    model_id: int
    pipeline_id: int | None
    target_column: str
    task_type: str
    hyperparameters: str
    split_strategy: str
    split_params: str
    batch_id: str
    status: str
    metrics: str
    confusion_matrix: str
    roc_curve_data: str
    learning_curve_data: str
    feature_importance: str
    residual_data: str
    model_artifact_path: str
    training_duration_sec: float
    error_message: str
    created_at: datetime
    updated_at: datetime


class CompareRunsRequest(BaseModel):
    run_ids: list[int]


class BatchRunItem(BaseModel):
    model_id: int
    name: str
    hyperparameters: dict = {}


class TrainingRunBatchCreate(BaseModel):
    dataset_id: int
    target_column: str
    task_type: str
    pipeline_id: int | None = None
    split_strategy: str = "holdout"
    split_params: dict = {"test_size": 0.2}
    runs: list[BatchRunItem]
