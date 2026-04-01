from datetime import datetime
from sqlmodel import Field, SQLModel


class TrainingRun(SQLModel, table=True):
    __tablename__ = "training_run"

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    dataset_id: int = Field(foreign_key="dataset.id", index=True)
    model_id: int = Field(foreign_key="ml_model_registry.id", index=True)
    pipeline_id: int | None = Field(default=None, foreign_key="feature_pipeline.id")
    target_column: str
    task_type: str  # classification | regression
    # JSON dict of chosen hyperparams
    hyperparameters: str = Field(default="{}")
    # holdout | kfold | stratified_kfold
    split_strategy: str = Field(default="holdout")
    # JSON: {"test_size": 0.2} or {"n_splits": 5}
    split_params: str = Field(default='{"test_size": 0.2}')
    # UUID grouping runs from the same batch; empty for single runs
    batch_id: str = Field(default="", index=True)
    # pending | running | completed | failed
    status: str = Field(default="pending")
    # JSON dict of computed metrics
    metrics: str = Field(default="{}")
    # JSON 2D array (classification only)
    confusion_matrix: str = Field(default="")
    # JSON {fpr, tpr, thresholds} (classification only)
    roc_curve_data: str = Field(default="")
    # JSON {train_sizes, train_scores, val_scores}
    learning_curve_data: str = Field(default="")
    # JSON {feature_names, importances}
    feature_importance: str = Field(default="")
    # JSON {y_true, y_pred} (regression residual plot)
    residual_data: str = Field(default="")
    model_artifact_path: str = Field(default="")
    training_duration_sec: float = Field(default=0.0)
    error_message: str = Field(default="")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
