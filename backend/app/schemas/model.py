from datetime import datetime
from pydantic import BaseModel


class MLModelRead(BaseModel):
    id: int
    name: str
    display_name: str
    task_type: str
    library: str
    class_path: str
    description: str
    is_custom: bool
    hyperparameters: str  # JSON
    default_params: str   # JSON
    created_at: datetime


class CustomModelCreate(BaseModel):
    name: str
    display_name: str
    task_type: str
    class_name: str
    description: str = ""
    hyperparameters: dict = {}
    default_params: dict = {}
