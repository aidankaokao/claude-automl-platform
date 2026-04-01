from datetime import datetime
from sqlmodel import Field, SQLModel


class MLModelRegistry(SQLModel, table=True):
    __tablename__ = "ml_model_registry"

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    display_name: str
    task_type: str  # classification | regression
    library: str    # sklearn | xgboost | lightgbm | custom
    class_path: str
    description: str = Field(default="")
    is_custom: bool = Field(default=False)
    custom_file_path: str | None = Field(default=None)
    # JSON schema defining tunable params
    hyperparameters: str = Field(default="{}")
    # JSON dict of defaults
    default_params: str = Field(default="{}")
    created_at: datetime = Field(default_factory=datetime.utcnow)
