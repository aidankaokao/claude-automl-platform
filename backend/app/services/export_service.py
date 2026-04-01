"""
Export trained models to various formats.
"""
import json
from pathlib import Path
from datetime import datetime

import joblib
from fastapi import HTTPException
from sqlmodel import Session

from app.models.training_run import TrainingRun
from app.models.dataset import Dataset
from app.models.ml_model import MLModelRegistry
from app.utils.file_storage import get_export_path


def get_run_or_404(run_id: int, session: Session) -> TrainingRun:
    run = session.get(TrainingRun, run_id)
    if not run or run.status != "completed":
        raise HTTPException(status_code=404, detail="Completed training run not found")
    return run


def export_joblib(run_id: int, session: Session) -> Path:
    """Return path to the existing joblib artifact."""
    run = get_run_or_404(run_id, session)
    path = Path(run.model_artifact_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Model artifact not found on disk")
    return path


def export_onnx(run_id: int, session: Session) -> Path:
    """Convert sklearn pipeline to ONNX format."""
    try:
        from skl2onnx import convert_sklearn
        from skl2onnx.common.data_types import FloatTensorType
    except ImportError:
        raise HTTPException(status_code=500, detail="skl2onnx not installed")

    run = get_run_or_404(run_id, session)
    joblib_path = Path(run.model_artifact_path)
    if not joblib_path.exists():
        raise HTTPException(status_code=404, detail="Model artifact not found")

    pipeline = joblib.load(str(joblib_path))

    # Infer input shape from dataset
    dataset = session.get(Dataset, run.dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    import pandas as pd
    df = pd.read_parquet(Path(dataset.file_path))
    n_features = df.shape[1] - 1  # exclude target column

    try:
        initial_type = [("float_input", FloatTensorType([None, n_features]))]
        onnx_model = convert_sklearn(pipeline, initial_types=initial_type)
    except Exception as e:
        raise HTTPException(
            status_code=422,
            detail=f"ONNX conversion failed: {e}. Not all models support ONNX export."
        )

    onnx_path = get_export_path(run_id, "onnx")
    onnx_path.parent.mkdir(parents=True, exist_ok=True)
    with open(onnx_path, "wb") as f:
        f.write(onnx_model.SerializeToString())

    return onnx_path


def generate_model_card(run_id: int, session: Session) -> str:
    """Generate a markdown model card for the training run."""
    run = get_run_or_404(run_id, session)
    model_reg = session.get(MLModelRegistry, run.model_id)
    dataset = session.get(Dataset, run.dataset_id)

    metrics = json.loads(run.metrics) if run.metrics else {}
    hyperparams = json.loads(run.hyperparameters) if run.hyperparameters else {}
    fi = json.loads(run.feature_importance) if run.feature_importance else {}

    metrics_table = "\n".join(
        f"| {k} | {v:.4f} |" for k, v in metrics.items() if v is not None
    )

    fi_table = ""
    if fi.get("feature_names"):
        rows = "\n".join(
            f"| {n} | {v:.4f} |"
            for n, v in zip(fi["feature_names"], fi["importances"])
        )
        fi_table = f"""
## Feature Importance

| Feature | Importance |
|---|---|
{rows}
"""

    params_table = "\n".join(f"| {k} | {v} |" for k, v in hyperparams.items())

    card = f"""# Model Card: {run.name}

Generated: {datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")}

## Model Information

| Field | Value |
|---|---|
| Model | {model_reg.display_name if model_reg else "Unknown"} |
| Task Type | {run.task_type} |
| Training Duration | {run.training_duration_sec:.2f}s |
| Status | {run.status} |

## Dataset

| Field | Value |
|---|---|
| Name | {dataset.name if dataset else "Unknown"} |
| Rows | {dataset.row_count if dataset else "Unknown"} |
| Target Column | {run.target_column} |

## Hyperparameters

| Parameter | Value |
|---|---|
{params_table}

## Validation Metrics

| Metric | Value |
|---|---|
{metrics_table}

{fi_table}

## Usage

```python
import joblib
import pandas as pd

# Load the model
pipeline = joblib.load("run_{run_id}.joblib")

# Make predictions
X = pd.read_csv("your_data.csv")
predictions = pipeline.predict(X)
```
"""
    return card
